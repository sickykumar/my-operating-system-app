const { execFile } = require('child_process');

const BIOS_INFO_SCRIPT = `
$ErrorActionPreference = 'Stop'
$bios = Get-CimInstance Win32_BIOS -ErrorAction Stop | Select-Object -First 1
$system = Get-CimInstance Win32_ComputerSystem -ErrorAction Stop | Select-Object -First 1
$board = Get-CimInstance Win32_BaseBoard -ErrorAction Stop | Select-Object -First 1
$os = Get-CimInstance Win32_OperatingSystem -ErrorAction Stop | Select-Object -First 1
$processors = @(Get-CimInstance Win32_Processor -ErrorAction Stop | ForEach-Object {
  [PSCustomObject]@{
    name = $_.Name
    manufacturer = $_.Manufacturer
    cores = $_.NumberOfCores
    logicalProcessors = $_.NumberOfLogicalProcessors
    maxClockMHz = $_.MaxClockSpeed
  }
})
$memoryModules = @(Get-CimInstance Win32_PhysicalMemory -ErrorAction Stop | ForEach-Object {
  [PSCustomObject]@{
    capacityBytes = [uint64]$_.Capacity
    speedMHz = $_.Speed
    manufacturer = $_.Manufacturer
    partNumber = $_.PartNumber
  }
})
$installedMemoryBytes = [uint64](($memoryModules | Measure-Object -Property capacityBytes -Sum).Sum)
$graphics = @(Get-CimInstance Win32_VideoController -ErrorAction Stop | ForEach-Object {
  [PSCustomObject]@{
    name = $_.Name
    videoProcessor = $_.VideoProcessor
    driverVersion = $_.DriverVersion
  }
})
$storage = @(Get-CimInstance Win32_DiskDrive -ErrorAction Stop | ForEach-Object {
  [PSCustomObject]@{
    model = $_.Model
    interfaceType = $_.InterfaceType
    mediaType = $_.MediaType
    sizeBytes = if ($_.Size) { [uint64]$_.Size } else { $null }
    status = $_.Status
  }
})
$releaseDate = $null
if ($bios.ReleaseDate) {
  try { $releaseDate = ([datetime]$bios.ReleaseDate).ToString('o') } catch { $releaseDate = $null }
}
$lastBootUpTime = if ($os.LastBootUpTime) { ([datetime]$os.LastBootUpTime).ToString('o') } else { $null }
$installDate = if ($os.InstallDate) { ([datetime]$os.InstallDate).ToString('o') } else { $null }
[PSCustomObject]@{
  capturedAt = (Get-Date).ToString('o')
  bios = [PSCustomObject]@{
    manufacturer = $bios.Manufacturer
    version = $bios.SMBIOSBIOSVersion
    releaseDate = $releaseDate
    smbiosVersion = "$($bios.SMBIOSMajorVersion).$($bios.SMBIOSMinorVersion)"
  }
  system = [PSCustomObject]@{
    manufacturer = $system.Manufacturer
    model = $system.Model
    systemType = $system.SystemType
  }
  board = [PSCustomObject]@{
    manufacturer = $board.Manufacturer
    product = $board.Product
    version = $board.Version
  }
  os = [PSCustomObject]@{
    name = $os.Caption
    version = $os.Version
    build = $os.BuildNumber
    architecture = $os.OSArchitecture
    installDate = $installDate
    lastBootUpTime = $lastBootUpTime
  }
  processors = $processors
  memory = [PSCustomObject]@{
    installedBytes = $installedMemoryBytes
    usableBytes = [uint64]([double]$os.TotalVisibleMemorySize * 1024)
    freeBytes = [uint64]([double]$os.FreePhysicalMemory * 1024)
    modules = $memoryModules
  }
  graphics = $graphics
  storage = $storage
} | ConvertTo-Json -Depth 6 -Compress
`;

const CACHE_MS = 5 * 60 * 1000;
let cachedInfo = null;
let cachedAt = 0;
let infoRequest = null;

function runPowerShell(script) {
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { windowsHide: true, timeout: 15_000, maxBuffer: 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr.trim() || `Firmware information query failed: ${error.message}`));
          return;
        }
        try {
          resolve(JSON.parse(stdout.trim()));
        } catch (parseError) {
          reject(new Error(`Firmware information query returned invalid data: ${parseError.message}`));
        }
      }
    );
  });
}

function getBiosInfo(forceRefresh = false) {
  if (process.platform !== 'win32') {
    return Promise.reject(new Error('BIOS and firmware information is available on Windows only.'));
  }
  if (!forceRefresh && cachedInfo && Date.now() - cachedAt < CACHE_MS) {
    return Promise.resolve(cachedInfo);
  }
  if (infoRequest) return infoRequest;

  infoRequest = runPowerShell(BIOS_INFO_SCRIPT)
    .then((info) => {
      cachedInfo = info;
      cachedAt = Date.now();
      return info;
    })
    .finally(() => {
      infoRequest = null;
    });
  return infoRequest;
}

module.exports = {
  getBiosInfo,
  refreshBiosInfo: () => getBiosInfo(true),
};
