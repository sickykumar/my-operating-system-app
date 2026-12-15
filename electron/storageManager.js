const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const APPDATA_ENTRY_LIMIT_PER_ROOT = 30_000;
const TEMP_ENTRY_LIMIT = 120_000;
const STORAGE_OVERVIEW_CACHE_MS = 60_000;
const GIBIBYTE = 1024 ** 3;
const STORAGE_ALERT_THRESHOLDS = {
  tempSizeBytes: GIBIBYTE,
  tempFileCount: 10_000,
  cDriveFreeBytes: 10 * GIBIBYTE,
  cDriveFreeRatio: 0.1,
  cooldownMs: 24 * 60 * 60 * 1000,
};
let storageOverviewCache = null;
let storageOverviewCachedAt = 0;
let storageOverviewRequest = null;

function getTempRoots() {
  const candidates = [
    { label: 'User temp (%TEMP%)', path: process.env.TEMP || os.tmpdir() },
    { label: 'Windows temp', path: path.join(process.env.SystemRoot || 'C:\\Windows', 'Temp') },
  ];
  const seen = new Set();
  return candidates.filter((root) => {
    const resolved = path.resolve(root.path);
    if (path.basename(resolved).toLowerCase() !== 'temp' || resolved === path.parse(resolved).root) return false;
    const key = resolved.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map((root) => ({ ...root, path: path.resolve(root.path) }));
}

function getAppDataRoots() {
  const home = os.homedir();
  return [
    { label: 'Local', path: process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local') },
    { label: 'Roaming', path: process.env.APPDATA || path.join(home, 'AppData', 'Roaming') },
    { label: 'LocalLow', path: path.join(home, 'AppData', 'LocalLow') },
  ];
}

async function scanDirectory(root, budget) {
  const pending = [root];
  let sizeBytes = 0;
  let fileCount = 0;
  let scannedEntries = 0;
  let errorCount = 0;
  let truncated = false;

  while (pending.length && budget.remaining > 0) {
    const current = pending.pop();
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      errorCount += 1;
      continue;
    }

    for (let index = 0; index < entries.length; index += 1) {
      if (budget.remaining <= 0) {
        truncated = true;
        break;
      }
      budget.remaining -= 1;
      scannedEntries += 1;
      const entry = entries[index];
      if (entry.isSymbolicLink()) continue;

      const entryPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        pending.push(entryPath);
      } else if (entry.isFile()) {
        fileCount += 1;
        try {
          sizeBytes += (await fs.stat(entryPath)).size;
        } catch {
          errorCount += 1;
        }
      }
    }

    if (truncated) {
      break;
    }
  }

  return {
    sizeBytes,
    fileCount,
    scannedEntries,
    errorCount,
    complete: pending.length === 0 && !truncated,
  };
}

async function getTempOverview() {
  const roots = [];
  for (const root of getTempRoots()) {
    let rootStat;
    try {
      rootStat = await fs.lstat(root.path);
    } catch (error) {
      if (error.code === 'ENOENT') continue;
      throw new Error(`Unable to inspect ${root.label}: ${error.message}`);
    }
    if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
      throw new Error(`Refusing to inspect an unsafe temporary folder: ${root.path}`);
    }

    const result = await scanDirectory(root.path, { remaining: TEMP_ENTRY_LIMIT });
    roots.push({
      label: root.label,
      path: root.path,
      ...result,
    });
  }

  return {
    roots,
    sizeBytes: roots.reduce((total, root) => total + root.sizeBytes, 0),
    fileCount: roots.reduce((total, root) => total + root.fileCount, 0),
    scannedEntries: roots.reduce((total, root) => total + root.scannedEntries, 0),
    errorCount: roots.reduce((total, root) => total + root.errorCount, 0),
    complete: roots.every((root) => root.complete && root.errorCount === 0),
  };
}

async function getAppDataOverview() {
  const areas = [];
  for (const root of getAppDataRoots()) {
    let entries;
    try {
      entries = await fs.readdir(root.path, { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') continue;
      areas.push({ label: root.label, folders: [], error: error.message, complete: false });
      continue;
    }

    const directories = entries.filter((entry) => entry.isDirectory() && !entry.isSymbolicLink());
    const budget = { remaining: APPDATA_ENTRY_LIMIT_PER_ROOT };
    const folders = [];
    for (const entry of directories) {
      if (budget.remaining <= 0) break;
      const result = await scanDirectory(path.join(root.path, entry.name), budget);
      folders.push({
        name: entry.name,
        sizeBytes: result.sizeBytes,
        scannedEntries: result.scannedEntries,
        errorCount: result.errorCount,
        complete: result.complete,
      });
    }
    folders.sort((a, b) => b.sizeBytes - a.sizeBytes);
    areas.push({
      label: root.label,
      folders: folders.slice(0, 12),
      complete: budget.remaining > 0 && folders.every((folder) => folder.complete && folder.errorCount === 0),
      scannedEntries: APPDATA_ENTRY_LIMIT_PER_ROOT - budget.remaining,
      errorCount: folders.reduce((total, folder) => total + folder.errorCount, 0),
    });
  }
  return areas;
}

async function getStorageOverview(forceRefresh = false) {
  if (process.platform !== 'win32') {
    throw new Error('Storage cleanup and AppData analysis are currently available on Windows.');
  }
  if (!forceRefresh && storageOverviewCache && Date.now() - storageOverviewCachedAt < STORAGE_OVERVIEW_CACHE_MS) {
    return storageOverviewCache;
  }
  if (storageOverviewRequest) return storageOverviewRequest;

  storageOverviewRequest = Promise.all([getTempOverview(), getAppDataOverview()])
    .then(([temporary, appData]) => {
      storageOverviewCache = { temporary, appData, generatedAt: new Date().toISOString() };
      storageOverviewCachedAt = Date.now();
      return storageOverviewCache;
    })
    .finally(() => {
      storageOverviewRequest = null;
    });
  return storageOverviewRequest;
}

async function getStorageAlertMetrics() {
  if (process.platform !== 'win32') {
    throw new Error('Storage alerts are currently available on Windows.');
  }
  const [temporary, drive] = await Promise.all([
    getTempOverview(),
    fs.statfs('C:\\'),
  ]);
  const blockSize = Number(drive.bsize);
  const totalBytes = Number(drive.blocks) * blockSize;
  const availableBlocks = drive.bavail !== undefined && drive.bavail !== null &&
    Number.isFinite(Number(drive.bavail))
    ? Number(drive.bavail)
    : Number(drive.bfree);
  return {
    temporaryBytes: temporary.sizeBytes,
    temporaryFileCount: temporary.fileCount,
    temporaryComplete: temporary.complete,
    cDriveFreeBytes: availableBlocks * blockSize,
    cDriveTotalBytes: totalBytes,
  };
}

function getStorageAlertCandidates(metrics, state, now = Date.now()) {
  const { cooldownMs, tempSizeBytes, tempFileCount, cDriveFreeBytes, cDriveFreeRatio } =
    STORAGE_ALERT_THRESHOLDS;
  const canNotify = (key) => {
    const lastSentAt = Date.parse(state[key] || '');
    return !Number.isFinite(lastSentAt) || now - lastSentAt >= cooldownMs;
  };
  const freeRatio = metrics.cDriveTotalBytes > 0
    ? metrics.cDriveFreeBytes / metrics.cDriveTotalBytes
    : 1;
  return {
    temporary: (metrics.temporaryBytes >= tempSizeBytes || metrics.temporaryFileCount >= tempFileCount) &&
      canNotify('temporary'),
    cDrive: metrics.cDriveTotalBytes > 0 &&
      (metrics.cDriveFreeBytes <= cDriveFreeBytes || freeRatio <= cDriveFreeRatio) &&
      canNotify('cDrive'),
  };
}

async function cleanDirectoryContents(root) {
  let entries;
  try {
    const rootStat = await fs.lstat(root);
    if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
      throw new Error(`Refusing to clean an unsafe temporary folder: ${root}`);
    }
    entries = await fs.readdir(root, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return { removedItems: 0, skippedLinks: 0, failedItems: 0 };
    throw error;
  }

  let removedItems = 0;
  let skippedLinks = 0;
  let failedItems = 0;
  for (const entry of entries) {
    if (entry.isSymbolicLink()) {
      skippedLinks += 1;
      continue;
    }
    try {
      await fs.rm(path.join(root, entry.name), { recursive: true, force: false });
      removedItems += 1;
    } catch {
      failedItems += 1;
    }
  }
  return { removedItems, skippedLinks, failedItems };
}

async function cleanTempFiles() {
  if (process.platform !== 'win32') {
    throw new Error('Temporary file cleanup is currently available on Windows.');
  }

  const before = await getTempOverview();
  let removedItems = 0;
  let skippedLinks = 0;
  let failedItems = 0;
  for (const root of before.roots) {
    const result = await cleanDirectoryContents(root.path);
    removedItems += result.removedItems;
    skippedLinks += result.skippedLinks;
    failedItems += result.failedItems;
  }
  const remaining = await getTempOverview();
  return {
    removedItems,
    skippedLinks,
    failedItems,
    bytesFreed: Math.max(0, before.sizeBytes - remaining.sizeBytes),
    remainingBytes: remaining.sizeBytes,
    estimateComplete: before.complete && remaining.complete,
  };
}

module.exports = {
  getStorageOverview,
  refreshStorageOverview: () => getStorageOverview(true),
  getTempOverview,
  getStorageAlertMetrics,
  getStorageAlertCandidates,
  STORAGE_ALERT_THRESHOLDS,
  cleanTempFiles,
  cleanDirectoryContents,
};
