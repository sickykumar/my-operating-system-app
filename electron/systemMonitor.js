const { execFile } = require('child_process');
const os = require('os');

const RESTRICTED_PROCESS_NAMES = new Set([
  'csrss',
  'dwm',
  'explorer',
  'lsass',
  'registry',
  'services',
  'smss',
  'system',
  'system idle process',
  'wininit',
  'winlogon',
  'svchost',
]);

const SNAPSHOT_SCRIPT = `
$ErrorActionPreference = 'Stop'
$processes = @(Get-Process | Select-Object @{n='id';e={$_.Id}}, @{n='name';e={$_.ProcessName}}, @{n='cpuSeconds';e={$_.CPU}}, @{n='memoryBytes';e={$_.WorkingSet64}})
$disks = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | Select-Object @{n='name';e={$_.DeviceID}}, @{n='label';e={$_.VolumeName}}, @{n='totalBytes';e={$_.Size}}, @{n='freeBytes';e={$_.FreeSpace}})
$network = @(Get-CimInstance Win32_NetworkAdapterConfiguration -Filter 'IPEnabled=True' | Select-Object @{n='name';e={$_.Description}}, @{n='addresses';e={@($_.IPAddress)}}, @{n='gateway';e={@($_.DefaultIPGateway)}})
$batteryStatic = @(Get-CimInstance -Namespace 'root/WMI' -ClassName BatteryStaticData -ErrorAction SilentlyContinue)
$batteryFull = @(Get-CimInstance -Namespace 'root/WMI' -ClassName BatteryFullChargedCapacity -ErrorAction SilentlyContinue)
$batteryIndex = 0
$batteries = @(Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | ForEach-Object {
  $battery = $_
  $deviceKey = ([string]$battery.PNPDeviceID) -replace '_\\d+$', ''
  $static = $batteryStatic | Where-Object { (($_.InstanceName -replace '_\\d+$', '')) -eq $deviceKey } | Select-Object -First 1
  $full = $batteryFull | Where-Object { (($_.InstanceName -replace '_\\d+$', '')) -eq $deviceKey } | Select-Object -First 1
  if (-not $static -and $batteryIndex -lt $batteryStatic.Count) { $static = $batteryStatic[$batteryIndex] }
  if (-not $full -and $batteryIndex -lt $batteryFull.Count) { $full = $batteryFull[$batteryIndex] }
  $designCapacity = if ([double]$battery.DesignCapacity -gt 0) { $battery.DesignCapacity } elseif ($static -and [double]$static.DesignedCapacity -gt 0) { $static.DesignedCapacity } else { $null }
  $fullChargeCapacity = if ([double]$battery.FullChargeCapacity -gt 0) { $battery.FullChargeCapacity } elseif ($full -and [double]$full.FullChargedCapacity -gt 0) { $full.FullChargedCapacity } else { $null }
  $batteryIndex++
  [PSCustomObject]@{ name=$battery.Name; chargePercent=$battery.EstimatedChargeRemaining; designCapacity=$designCapacity; fullChargeCapacity=$fullChargeCapacity; status=$battery.BatteryStatus }
})
$startup = @(Get-CimInstance Win32_StartupCommand | Select-Object Name, Command, Location, User)
[PSCustomObject]@{ processes=$processes; disks=$disks; network=$network; batteries=$batteries; startup=$startup } | ConvertTo-Json -Depth 6 -Compress
`;

let previousCpuSample = null;
let previousProcessSample = null;
let previousProcessSampleAt = 0;
let latestProcesses = new Map();

function runPowerShell(script) {
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { windowsHide: true, timeout: 15_000, maxBuffer: 8 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr.trim() || `Windows system query failed: ${error.message}`));
          return;
        }
        try {
          resolve(JSON.parse(stdout.trim() || '{}'));
        } catch (parseError) {
          reject(new Error(`Windows system query returned invalid data: ${parseError.message}`));
        }
      }
    );
  });
}

function asArray(value) {
  if (value === null || value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function asStringArray(value) {
  return asArray(value).map((entry) => String(entry));
}

function sampleSystemCpu() {
  const current = os.cpus().map((cpu) => cpu.times);
  if (!previousCpuSample || current.length !== previousCpuSample.length) {
    previousCpuSample = current;
    return null;
  }

  let totalDelta = 0;
  let idleDelta = 0;
  current.forEach((cpu, index) => {
    const previous = previousCpuSample[index];
    const total = Object.values(cpu).reduce((sum, value) => sum + value, 0);
    const previousTotal = Object.values(previous).reduce((sum, value) => sum + value, 0);
    totalDelta += Math.max(0, total - previousTotal);
    idleDelta += Math.max(0, cpu.idle - previous.idle);
  });
  previousCpuSample = current;
  if (totalDelta <= 0) return null;
  return Math.max(0, Math.min(100, ((totalDelta - idleDelta) / totalDelta) * 100));
}

function getProcessCpuPercent(processInfo, elapsedSeconds) {
  const oldCpu = previousProcessSample?.get(processInfo.id);
  if (!oldCpu || elapsedSeconds <= 0) return 0;
  const cpuDelta = Math.max(0, processInfo.cpuSeconds - oldCpu);
  return Math.min(100, (cpuDelta / elapsedSeconds / Math.max(1, os.cpus().length)) * 100);
}

async function getSnapshot(protectedPids = []) {
  if (process.platform !== 'win32') {
    throw new Error('System Monitor process and device details are currently available on Windows.');
  }

  const raw = await runPowerShell(SNAPSHOT_SCRIPT);
  const now = Date.now();
  const elapsedSeconds = previousProcessSampleAt ? (now - previousProcessSampleAt) / 1000 : 0;
  const protectedIds = new Set(protectedPids);
  const processes = asArray(raw.processes).map((entry) => {
    const id = Number(entry.id);
    const name = String(entry.name || 'Unknown');
    const restricted = RESTRICTED_PROCESS_NAMES.has(name.toLowerCase());
    const protectedProcess = protectedIds.has(id);
    const cpuSeconds = Number(entry.cpuSeconds) || 0;
    const memoryBytes = Number(entry.memoryBytes) || 0;
    return {
      id,
      name,
      cpuSeconds,
      cpuPercent: getProcessCpuPercent({ id, cpuSeconds }, elapsedSeconds),
      memoryBytes,
      canEnd: id > 4 && !restricted && !protectedProcess,
      endReason: id <= 4
        ? 'Windows system process'
        : restricted
        ? 'Protected Windows process'
        : protectedProcess
        ? 'Operating System process'
        : '',
    };
  });

  previousProcessSample = new Map(processes.map((entry) => [entry.id, entry.cpuSeconds]));
  previousProcessSampleAt = now;
  latestProcesses = new Map(processes.map((entry) => [entry.id, entry]));

  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();
  return {
    generatedAt: new Date(now).toISOString(),
    hostname: os.hostname(),
    osRelease: os.release(),
    cpuPercent: sampleSystemCpu(),
    cpuCores: os.cpus().length,
    memory: {
      totalBytes: totalMemory,
      freeBytes: freeMemory,
      usedBytes: Math.max(0, totalMemory - freeMemory),
    },
    processes,
    disks: asArray(raw.disks),
    network: asArray(raw.network).map((adapter) => ({
      ...adapter,
      addresses: asStringArray(adapter.addresses),
      gateway: asStringArray(adapter.gateway),
    })),
    batteries: asArray(raw.batteries),
    startup: asArray(raw.startup),
  };
}

async function endProcess(pid, protectedPids = []) {
  if (process.platform !== 'win32') {
    throw new Error('Ending processes is only supported on Windows.');
  }
  if (!Number.isSafeInteger(pid) || pid <= 4) {
    throw new Error('Windows system processes cannot be ended.');
  }
  if (protectedPids.includes(pid)) {
    throw new Error('Operating System processes cannot be ended from System Monitor.');
  }

  const knownProcess = latestProcesses.get(pid);
  if (!knownProcess || !knownProcess.canEnd) {
    throw new Error(knownProcess?.endReason || 'Refresh the process list before ending this process.');
  }

  const current = await runPowerShell(
    `$process = Get-Process -Id ${pid} -ErrorAction Stop; [PSCustomObject]@{ id=$process.Id; name=$process.ProcessName } | ConvertTo-Json -Compress`
  );
  if (Number(current.id) !== pid || String(current.name).toLowerCase() !== knownProcess.name.toLowerCase()) {
    throw new Error('The selected process changed. Refresh the list and try again.');
  }

  return new Promise((resolve, reject) => {
    execFile(
      'taskkill.exe',
      ['/PID', String(pid), '/F'],
      { windowsHide: true, timeout: 10_000 },
      (error, _stdout, stderr) => {
        if (error) {
          reject(new Error(stderr.trim() || `Unable to end ${knownProcess.name} (${pid}): ${error.message}`));
          return;
        }
        latestProcesses.delete(pid);
        resolve({ pid, name: knownProcess.name, ended: true });
      }
    );
  });
}

module.exports = { getSnapshot, endProcess };
