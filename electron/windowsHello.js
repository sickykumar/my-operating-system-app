const { execFile } = require('child_process');
const crypto = require('crypto');

function runPowerShell(script) {
  return new Promise((resolve, reject) => {
    const encoded = Buffer.from(script, 'utf16le').toString('base64');
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
      { windowsHide: true, timeout: 60_000 },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr?.trim() || error.message));
          return;
        }
        resolve((stdout || '').trim());
      }
    );
  });
}

const WINRT_HELPER = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Security.Credentials.UI.UserConsentVerifier,Windows.Security.Credentials.UI,ContentType=WindowsRuntime] | Out-Null
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'
})[0]
`;

async function checkAvailability() {
  if (process.platform !== 'win32') {
    return { available: false, status: 'UnsupportedPlatform' };
  }
  const script = `
${WINRT_HELPER}
$op = [Windows.Security.Credentials.UI.UserConsentVerifier]::CheckAvailabilityAsync()
$task = $asTaskGeneric.MakeGenericMethod([Windows.Security.Credentials.UI.UserConsentVerifierAvailability]).Invoke($null, @($op))
$result = $task.GetAwaiter().GetResult()
Write-Output $result.ToString()
`;
  try {
    const status = await runPowerShell(script);
    return {
      available: status === 'Available',
      status: status || 'Unknown',
    };
  } catch (error) {
    return {
      available: false,
      status: 'Unavailable',
      error: error.message,
    };
  }
}

async function requestVerification(message = 'Unlock Operating System Personal Vault') {
  if (process.platform !== 'win32') {
    return { verified: false, available: false, status: 'UnsupportedPlatform', fallbackRequired: true };
  }
  const avail = await checkAvailability();
  if (!avail.available) {
    return {
      verified: false,
      available: false,
      status: avail.status,
      fallbackRequired: true,
    };
  }

  const safeMsg = String(message || 'Unlock Personal Vault').replace(/'/g, "''").slice(0, 120);
  const script = `
${WINRT_HELPER}
$op = [Windows.Security.Credentials.UI.UserConsentVerifier]::RequestVerificationAsync('${safeMsg}')
$task = $asTaskGeneric.MakeGenericMethod([Windows.Security.Credentials.UI.UserConsentVerificationResult]).Invoke($null, @($op))
$result = $task.GetAwaiter().GetResult()
Write-Output $result.ToString()
`;
  try {
    const status = await runPowerShell(script);
    return {
      verified: status === 'Verified',
      available: true,
      status,
      fallbackRequired: false,
    };
  } catch (error) {
    return {
      verified: false,
      available: true,
      status: 'Error',
      error: error.message,
      fallbackRequired: false,
    };
  }
}

function hashPin(pin, saltHex = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(String(pin), saltHex, 32).toString('hex');
  return `${saltHex}:${derived}`;
}

function verifyPinHash(pin, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [saltHex, expectedHex] = stored.split(':');
  const actualBuf = crypto.scryptSync(String(pin), saltHex, 32);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

module.exports = {
  checkAvailability,
  requestVerification,
  hashPin,
  verifyPinHash,
};
