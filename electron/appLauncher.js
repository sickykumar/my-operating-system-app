const { execFile, spawn } = require('child_process');

let allowedAppIds = new Set();
let cachedApps = null;
let cachedAt = 0;

function runPowerShell(script) {
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { windowsHide: true, timeout: 15_000, maxBuffer: 2 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr.trim() || `Windows app listing failed: ${error.message}`));
          return;
        }
        try {
          resolve(JSON.parse(stdout.trim() || '[]'));
        } catch (parseError) {
          reject(new Error(`Windows app listing returned invalid data: ${parseError.message}`));
        }
      }
    );
  });
}

async function listApps(forceRefresh = false) {
  if (process.platform !== 'win32') {
    throw new Error('The App Launcher is currently available on Windows only.');
  }
  if (!forceRefresh && cachedApps && Date.now() - cachedAt < 60_000) return cachedApps;
  const result = await runPowerShell(
    "Get-StartApps | Where-Object { $_.Name -and $_.AppID } | Select-Object Name, AppID | ConvertTo-Json -Depth 2 -Compress"
  );
  const apps = (Array.isArray(result) ? result : [result])
    .filter((entry) => typeof entry.Name === 'string' && typeof entry.AppID === 'string')
    .map((entry) => ({ name: entry.Name.trim(), appId: entry.AppID.trim() }))
    .filter((entry) => entry.name && entry.appId)
    .sort((a, b) => a.name.localeCompare(b.name));
  allowedAppIds = new Set(apps.map((entry) => entry.appId));
  cachedApps = apps;
  cachedAt = Date.now();
  return apps;
}

function launchApp(appId) {
  if (process.platform !== 'win32') {
    throw new Error('Launching Start-menu apps is currently available on Windows only.');
  }
  if (!allowedAppIds.has(appId)) {
    throw new Error('Refresh the app list and select an installed Start-menu app.');
  }
  return new Promise((resolve, reject) => {
    const launcher = spawn(
      'explorer.exe',
      [`shell:AppsFolder\\${appId}`],
      { detached: true, windowsHide: true, stdio: 'ignore' }
    );
    launcher.once('error', (error) => {
      reject(new Error(`Unable to start the Windows app launcher: ${error.message}`));
    });
    launcher.once('spawn', () => {
      launcher.unref();
      resolve(true);
    });
  });
}

module.exports = { listApps, launchApp };
