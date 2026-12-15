const { app, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');

let getWindow = () => null;
let initialized = false;
let currentState = {
  status: 'idle', // 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error' | 'dev'
  version: null,
  progress: 0,
  message: 'Ready to check for updates.',
};

function emitStatus(patch) {
  currentState = { ...currentState, ...patch };
  const win = getWindow();
  if (win && !win.isDestroyed()) {
    win.webContents.send('updater:status', {
      ...currentState,
      currentVersion: app.getVersion(),
      isPackaged: app.isPackaged,
    });
  }
}

function initUpdater(windowGetter) {
  getWindow = typeof windowGetter === 'function' ? windowGetter : () => null;
  if (initialized) return;
  initialized = true;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    emitStatus({ status: 'checking', progress: 0, message: 'Checking for updates...' });
  });

  autoUpdater.on('update-available', (info) => {
    emitStatus({
      status: 'available',
      version: info?.version || null,
      progress: 0,
      message: `Version ${info?.version || 'new'} is available to download.`,
    });
  });

  autoUpdater.on('update-not-available', (info) => {
    emitStatus({
      status: 'not-available',
      version: info?.version || app.getVersion(),
      progress: 0,
      message: `You are on the latest version (v${app.getVersion()}).`,
    });
  });

  autoUpdater.on('download-progress', (progressObj) => {
    const pct = Math.max(0, Math.min(100, Math.round(progressObj?.percent || 0)));
    emitStatus({
      status: 'downloading',
      progress: pct,
      message: `Downloading update... ${pct}%`,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    emitStatus({
      status: 'downloaded',
      version: info?.version || currentState.version,
      progress: 100,
      message: `Version ${info?.version || 'new'} downloaded. Restart to install.`,
    });
  });

  autoUpdater.on('error', (err) => {
    emitStatus({
      status: 'error',
      progress: 0,
      message: err?.message ? `Update check failed: ${err.message}` : 'Update check failed.',
    });
  });
}

function registerUpdaterIpc() {
  ipcMain.handle('updater:getInfo', () => ({
    ...currentState,
    currentVersion: app.getVersion(),
    isPackaged: app.isPackaged,
  }));

  ipcMain.handle('updater:check', async () => {
    if (!app.isPackaged) {
      emitStatus({
        status: 'dev',
        progress: 0,
        message: 'Auto-update checks run in the packaged release build.',
      });
      return {
        ...currentState,
        currentVersion: app.getVersion(),
        isPackaged: app.isPackaged,
      };
    }

    try {
      await autoUpdater.checkForUpdates();
    } catch (err) {
      emitStatus({
        status: 'error',
        progress: 0,
        message: err?.message ? `Update check failed: ${err.message}` : 'Update check failed.',
      });
    }
    return {
      ...currentState,
      currentVersion: app.getVersion(),
      isPackaged: app.isPackaged,
    };
  });

  ipcMain.handle('updater:download', async () => {
    if (!app.isPackaged) {
      emitStatus({
        status: 'dev',
        message: 'Update downloads are only available in the packaged release build.',
      });
      return currentState;
    }
    try {
      await autoUpdater.downloadUpdate();
    } catch (err) {
      emitStatus({
        status: 'error',
        message: err?.message ? `Download failed: ${err.message}` : 'Download failed.',
      });
    }
    return currentState;
  });

  ipcMain.handle('updater:install', () => {
    if (!app.isPackaged) return false;
    setImmediate(() => autoUpdater.quitAndInstall(false, true));
    return true;
  });
}

module.exports = {
  initUpdater,
  registerUpdaterIpc,
};
