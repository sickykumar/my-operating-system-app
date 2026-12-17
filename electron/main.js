const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const { Readable } = require('stream');
const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  shell,
  Notification,
  clipboard,
  safeStorage,
  protocol,
  Tray,
  Menu,
  globalShortcut,
  net,
} = require('electron');
const { pathToFileURL } = require('url');
const db = require('./db');
const validators = require('./validators');
const systemMonitor = require('./systemMonitor');
const storageManager = require('./storageManager');
const biosInfo = require('./biosInfo');
const appLauncher = require('./appLauncher');
const updater = require('./updater');
const windowsHello = require('./windowsHello');
const vaultArchives = require('./vaultArchives');
const localAi = require('./localAi');
const aiGateway = require('./aiGateway');
const fileTools = require('./fileTools');
const screenTime = require('./screenTime');

const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac', '.webm']);
const STORAGE_ALERT_INTERVAL_MS = 30 * 60 * 1000;
const WELLNESS_INTERVAL_MS = 30 * 1000;

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return 'unknown size';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

function scanAudioFiles(filePaths) {
  return filePaths
    .filter((p) => AUDIO_EXTS.has(path.extname(p).toLowerCase()) && fs.existsSync(p))
    .map((p) => ({
      path: p,
      name: path.basename(p, path.extname(p)),
      url: `os-audio://local?path=${encodeURIComponent(p)}`,
    }));
}

function findChromeExecutable() {
    const candidates = [
      process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Google', 'Chrome', 'Application', 'chrome.exe'),
      process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    ].filter(Boolean);
    return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

function openInChrome(rawUrl) {
    let url;
    try {
      const clean = String(rawUrl || '').trim();
      const normalized = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
      url = new URL(normalized);
    } catch {
      throw new Error('This saved item is not a valid website URL.');
    }
    if (!['http:', 'https:'].includes(url.protocol)) {
      throw new Error('Only HTTP and HTTPS websites can be opened in Chrome.');
    }
    const executable = findChromeExecutable();
    if (!executable) {
      throw new Error('Google Chrome was not found in its standard Windows installation folders.');
    }
    return new Promise((resolve, reject) => {
      execFile(
        executable,
        [url.toString()],
        { windowsHide: true, timeout: 10_000 },
        (error, _stdout, stderr) => {
          if (error) {
            reject(new Error(stderr.trim() || `Unable to open the website in Chrome: ${error.message}`));
            return;
          }
          resolve();
        }
      );
    });
}

function validated(schema, handler) {
  return (_event, payload) => {
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return handler(parsed.data);
  };
}

let mainWindow = null;
let tray = null;
let trayMenuLabels = [];
let reminderInterval = null;
let storageAlertInterval = null;
let wellnessInterval = null;
let automationInterval = null;
let storageAlertCheckPromise = null;
let isQuitting = false;
let quickCaptureShortcutRegistered = false;

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function sendToRenderer(channel) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const send = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send(channel);
  };
  if (mainWindow.webContents.isLoading()) {
    mainWindow.webContents.once('did-finish-load', send);
  } else {
    send();
  }
}

function showDesktopNotification(type, title, body, clickChannel = null) {
  if (db.getDesktopSettings().notificationsPaused || !Notification.isSupported()) return false;
  const notification = new Notification({
    title,
    body,
    silent: !db.getWellnessSettings().audible,
  });
  if (clickChannel) {
    notification.on('click', () => {
      showMainWindow();
      sendToRenderer(clickChannel);
    });
  }
  notification.show();
  db.recordNotification({ type, title, body });
  sendToRenderer('system:notifications-updated');
  return true;
}

function updateTrayMenu() {
  if (!tray) return;
  const paused = db.getDesktopSettings().notificationsPaused;
  const template = [
    { label: 'Open Operating System', click: showMainWindow },
    { label: 'Quick Capture', click: () => { showMainWindow(); sendToRenderer('system:quick-capture'); } },
    {
      label: paused ? 'Resume Notifications' : 'Pause Notifications',
      click: () => {
        const settings = db.getDesktopSettings();
        db.saveDesktopSettings({ notificationsPaused: !settings.notificationsPaused });
        updateTrayMenu();
      },
    },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ];
  trayMenuLabels = template.filter((item) => item.label).map((item) => item.label);
  tray.setContextMenu(Menu.buildFromTemplate(template));
}

function createTray() {
  if (tray) return;
  const iconPath = path.join(__dirname, '..', 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
  if (!fs.existsSync(iconPath)) {
    console.error(`System tray icon not found: ${iconPath}`);
    return;
  }
  tray = new Tray(iconPath);
  tray.setToolTip('Operating System');
  tray.on('double-click', showMainWindow);
  updateTrayMenu();
}

function checkDueReminders() {
  try {
    if (db.getDesktopSettings().notificationsPaused || !Notification.isSupported()) return;
    for (const reminder of db.getDueReminders()) {
      showDesktopNotification(
        'reminder',
        'Operating System Reminder',
        reminder.title,
        'system:navigate-reminders'
      );
    }
  } catch (error) {
    console.error('Reminder scheduler failed:', error);
  }
}

function checkWellnessReminders() {
  try {
    if (db.getDesktopSettings().notificationsPaused || !Notification.isSupported()) return;
    const settings = db.getWellnessSettings();
    if (!settings.enabled) return;

    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const state = db.getWellnessState();
    const lastBreakAt = state.lastBreakAt ? Date.parse(state.lastBreakAt) : now;
    const lastWaterAt = state.lastWaterAt ? Date.parse(state.lastWaterAt) : now;
    const breakDue = now - lastBreakAt >= settings.breakMinutes * 60_000;
    const waterDue = now - lastWaterAt >= settings.waterMinutes * 60_000;

    if (!state.lastBreakAt || !state.lastWaterAt) {
      db.saveWellnessState({
        lastBreakAt: state.lastBreakAt || nowIso,
        lastWaterAt: state.lastWaterAt || nowIso,
      });
    }
    if (!breakDue && !waterDue) return;

    const nextState = {
      lastBreakAt: breakDue ? nowIso : state.lastBreakAt || nowIso,
      lastWaterAt: waterDue ? nowIso : state.lastWaterAt || nowIso,
    };
    db.saveWellnessState(nextState);
    const body = breakDue && waterDue
      ? 'Take a short work break and drink some water.'
      : breakDue
        ? 'Time to take a short work break.'
        : 'Time to drink some water.';
    showDesktopNotification('wellness', 'Wellness reminder', body);
  } catch (error) {
    console.error('Wellness reminder scheduler failed:', error);
  }
}

function checkAutomationSchedules() {
  try {
    if (db.getDesktopSettings().notificationsPaused || !Notification.isSupported()) return;
    const settings = db.getAutomationSettings();
    if (!settings.dailyBriefingEnabled) return;
    const now = new Date();
    const [hour, minute] = settings.dailyBriefingTime.split(':').map(Number);
    if (now.getHours() < hour || (now.getHours() === hour && now.getMinutes() < minute)) return;

    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (db.getAutomationState().lastBriefingDate === today) return;
    const data = db.getDashboardData();
    const dueReminders = data.reminders.filter((reminder) => {
      if (!reminder.due_at) return false;
      const due = Date.parse(reminder.due_at);
      return Number.isFinite(due) && due <= now.getTime() + 24 * 60 * 60 * 1000;
    }).length;
    const body = `${data.counts.pendingTasks} pending tasks and ${dueReminders} reminders due within 24 hours.`;
    if (showDesktopNotification('automation', 'Daily work briefing', body)) {
      db.saveAutomationState({ lastBriefingDate: today });
    }
  } catch (error) {
    console.error('Automation schedule failed:', error);
  }
}

function checkStorageAlerts() {
  if (storageAlertCheckPromise) return storageAlertCheckPromise;
  storageAlertCheckPromise = (async () => {
    try {
      if (process.platform !== 'win32' || db.getDesktopSettings().notificationsPaused || !Notification.isSupported()) return;
      const metrics = await storageManager.getStorageAlertMetrics();
      const state = db.getStorageAlertState();
      const nextState = { ...state };
      const now = Date.now();
      const candidates = storageManager.getStorageAlertCandidates(metrics, state, now);
      let stateChanged = false;
      const showStorageNotification = (key, body) => {
        showDesktopNotification(
          'storage',
          'Operating System Storage Alert',
          body,
          'system:navigate-system-monitor'
        );
        nextState[key] = new Date(now).toISOString();
        stateChanged = true;
      };

      if (candidates.temporary) {
        const qualifier = metrics.temporaryComplete ? '' : 'At least ';
        showStorageNotification(
          'temporary',
          `${qualifier}${metrics.temporaryFileCount.toLocaleString()} temporary files use ${formatBytes(metrics.temporaryBytes)}. Open System Monitor to review cleanup.`
        );
      }

      if (candidates.cDrive) {
        showStorageNotification(
          'cDrive',
          `C: has ${formatBytes(metrics.cDriveFreeBytes)} free (${Math.max(0, (metrics.cDriveFreeBytes / metrics.cDriveTotalBytes) * 100).toFixed(1)}%). Open System Monitor to review storage.`
        );
      }

      if (stateChanged) db.saveStorageAlertState(nextState);
    } catch (error) {
      console.error('Storage alert check failed:', error);
    }
  })().finally(() => {
    storageAlertCheckPromise = null;
  });
  return storageAlertCheckPromise;
}

async function runVerificationDatabaseChecks() {
  const markerTitle = 'Phase 4 persistence verification marker';
  let database = db.initDatabase();
  const markerPersisted = Boolean(database.prepare('SELECT id FROM tasks WHERE title = ?').get(markerTitle));
  if (!markerPersisted) {
    db.createTask({ title: markerTitle, dueLabel: 'Today', category: 'Verification', priority: 'low' });
  }

  const recurringTaskTitle = `Phase 4 recurring task ${Date.now()}`;
  db.createTask({
    title: recurringTaskTitle,
    dueLabel: 'Today',
    category: 'Verification',
    priority: 'low',
    recurring: 'monthly',
    dueAt: new Date(Date.now() - 60_000).toISOString(),
  });
  const recurringTask = database.prepare('SELECT id FROM tasks WHERE title = ? AND completed = 0').get(recurringTaskTitle);
  db.toggleTask(recurringTask.id);
  const recurringTaskRows = database.prepare('SELECT id, completed, due_at FROM tasks WHERE title = ?').all(recurringTaskTitle);
  const recurringTaskWorks = recurringTaskRows.length === 2 &&
    recurringTaskRows.some((task) => task.completed === 0 && new Date(task.due_at).getTime() > Date.now());
  recurringTaskRows.forEach((task) => db.deleteTask(task.id));

  const recurringReminderTitle = `Phase 4 recurring reminder ${Date.now()}`;
  db.createReminder({
    title: recurringReminderTitle,
    remindAt: 'Verification',
    recurring: 'monthly',
    dueAt: new Date(Date.now() - 60_000).toISOString(),
  });
  const recurringReminder = database.prepare('SELECT id FROM reminders WHERE title = ?').get(recurringReminderTitle);
  db.toggleReminder(recurringReminder.id);
  const recurringReminderRows = database.prepare('SELECT completed, due_at FROM reminders WHERE title = ?').all(recurringReminderTitle);
  const recurringReminderWorks = recurringReminderRows.length === 2 &&
    recurringReminderRows.some((reminder) => reminder.completed === 0 && new Date(reminder.due_at).getTime() > Date.now());
  database.prepare('DELETE FROM reminders WHERE title = ?').run(recurringReminderTitle);

  const dueTitle = `Phase 4 due reminder ${Date.now()}`;
  db.createReminder({ title: dueTitle, remindAt: 'Verification', dueAt: new Date(Date.now() - 60_000).toISOString() });
  const dueReminder = database.prepare('SELECT id FROM reminders WHERE title = ?').get(dueTitle);
  const firstClaim = db.getDueReminders().some((reminder) => reminder.id === dueReminder.id);
  const duplicateClaim = db.getDueReminders().some((reminder) => reminder.id === dueReminder.id);
  db.snoozeReminder(dueReminder.id);
  database = db.initDatabase();
  const snoozedReminder = database.prepare('SELECT notified_at, due_at FROM reminders WHERE id = ?').get(dueReminder.id);
  const reminderNotificationsWork = firstClaim && !duplicateClaim &&
    snoozedReminder.notified_at === null && new Date(snoozedReminder.due_at).getTime() > Date.now();
  db.deleteReminder(dueReminder.id);

  const focusBefore = database.prepare('SELECT COUNT(*) AS count FROM focus_sessions').get().count;
  db.logFocusSession({ durationMinutes: 1, startedAt: new Date(Date.now() - 60_000).toISOString() });
  const focusSessionsWork = database.prepare('SELECT COUNT(*) AS count FROM focus_sessions').get().count === focusBefore + 1;

  const settings = await mainWindow.webContents.executeJavaScript(
    "window.osApi.data.saveDesktopSettings({ minimizeToTray: false, notificationsPaused: false })"
  );
  const previousStorageAlertState = db.getStorageAlertState();
  const verificationStorageAlertState = {
    temporary: new Date(Date.now() - 60_000).toISOString(),
    cDrive: new Date(Date.now() - 120_000).toISOString(),
  };
  db.saveStorageAlertState(verificationStorageAlertState);
  const storageAlertStateRoundTrips = JSON.stringify(db.getStorageAlertState()) ===
    JSON.stringify(verificationStorageAlertState);
  db.saveStorageAlertState(previousStorageAlertState);
  const weeklyHistoryWorks = db.getWeeklyWorkHistory().length === 7;

  const previousWellnessSettings = db.getWellnessSettings();
  const wellnessProbe = db.saveWellnessSettings({
    breakMinutes: previousWellnessSettings.breakMinutes === 50 ? 51 : 50,
  });
  const wellnessSettingsRoundTrip = wellnessProbe.breakMinutes !== previousWellnessSettings.breakMinutes;
  db.saveWellnessSettings(previousWellnessSettings);

  const previousAutomationSettings = db.getAutomationSettings();
  const automationProbe = db.saveAutomationSettings({
    taskCompletionNotifications: !previousAutomationSettings.taskCompletionNotifications,
  });
  const automationSettingsRoundTrip = automationProbe.taskCompletionNotifications !==
    previousAutomationSettings.taskCompletionNotifications;
  db.saveAutomationSettings(previousAutomationSettings);

  const previousWorkspaceSettings = db.getWorkspaceSettings();
  const workspaceProbe = db.saveWorkspaceSettings({ selectedPreset: 'focus' });
  const workspaceSettingsRoundTrip = workspaceProbe.selectedPreset === 'focus';
  db.saveWorkspaceSettings(previousWorkspaceSettings);

  const verificationNotification = db.recordNotification({
    type: 'verification',
    title: 'Phase 6 notification test',
    body: 'Notification history round trip',
  });
  db.markNotificationRead(verificationNotification.id);
  const notificationProbe = db.getRecentNotifications(100).find((entry) => entry.id === verificationNotification.id);
  const notificationHistoryWorks = notificationProbe?.readAt === verificationNotification.createdAt ||
    Boolean(notificationProbe?.readAt);
  db.initDatabase().prepare('DELETE FROM notification_history WHERE id = ?').run(verificationNotification.id);

  const websiteTitle = `Phase 6 website test ${Date.now()}`;
  db.createVaultItem({
    title: websiteTitle,
    itemType: 'link',
    urlOrPath: 'https://example.invalid',
    category: 'Verification',
  });
  const websiteItem = db.initDatabase().prepare('SELECT id FROM vault_items WHERE title = ?').get(websiteTitle);
  db.recordWebsiteLaunch(websiteItem.id);
  const websiteUsage = db.initDatabase().prepare('SELECT launch_count FROM website_usage WHERE vault_item_id = ?').get(websiteItem.id);
  const websiteUsageWorks = websiteUsage?.launch_count === 1;
  db.deleteVaultItem(websiteItem.id);

  let encryptedVaultWorks = false;
  if (safeStorage.isEncryptionAvailable()) {
    const verificationSecret = `phase6-secret-${Date.now()}`;
    const secretRecords = db.createVaultSecret({
      title: 'Phase 6 encrypted-key test',
      provider: 'Verification',
      ciphertext: safeStorage.encryptString(verificationSecret),
    });
    const secretRecord = secretRecords[0];
    const encryptedValue = db.getVaultSecretCiphertext(secretRecord.id);
    const exportedData = JSON.stringify(db.exportAllJson());
    encryptedVaultWorks = Buffer.isBuffer(encryptedValue) &&
      safeStorage.decryptString(encryptedValue) === verificationSecret &&
      !exportedData.includes(verificationSecret) &&
      !JSON.stringify(secretRecords).includes(verificationSecret);
    db.deleteVaultSecret(secretRecord.id);
  }

  const expectedAutoBackup = database.prepare("SELECT value FROM settings WHERE key = 'phase4_verify_latest_auto_backup'").get()?.value;
  const autoBackupsAtStartup = db.listBackups().filter((entry) => entry.name.startsWith('os-auto-'));
  const latestAutoAtStartup = autoBackupsAtStartup[0]?.name || '';
  const autoBackupAtMostOncePerDay = !expectedAutoBackup || expectedAutoBackup === latestAutoAtStartup;
  for (let index = 0; index < 8; index += 1) {
    await db.backupDatabase('auto');
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  const rotatedAutoBackups = db.listBackups().filter((entry) => entry.name.startsWith('os-auto-'));
  const autoBackupRotationWorks = rotatedAutoBackups.length === 2;
  if (rotatedAutoBackups[0]) {
    db.initDatabase().prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('phase4_verify_latest_auto_backup', ?)")
      .run(rotatedAutoBackups[0].name);
  }
  const backup = await db.backupDatabase('manual');
  const restored = await db.restoreBackup(path.basename(backup.path));
  updateTrayMenu();
  const restoredMarker = restored.tasks.some((task) => task.title === markerTitle);
  const migrationVersion = db.initDatabase()
    .prepare('SELECT MAX(version) AS version FROM schema_migrations').get().version;
  const backupNames = db.listBackups().map((entry) => entry.name);

  return {
    schemaVersion: migrationVersion,
    sqliteMarkerPersisted: markerPersisted,
    recurringTaskWorks,
    recurringReminderWorks,
    reminderNotificationsWork,
    focusSessionsWork,
    desktopSettingsIpcWorks: settings.minimizeToTray === false && settings.notificationsPaused === false,
    storageAlertStateRoundTrips,
    weeklyHistoryWorks,
    wellnessSettingsRoundTrip,
    automationSettingsRoundTrip,
    workspaceSettingsRoundTrip,
    notificationHistoryWorks,
    websiteUsageWorks,
    encryptedVaultWorks,
    backupRestoreWorks: restoredMarker,
    autoBackupRotationWorks,
    autoBackupAtMostOncePerDay,
    autoBackupExists: backupNames.some((name) => name.startsWith('os-auto-')),
    trayPresent: Boolean(tray),
    trayMenuWorks: ['Open Operating System', 'Quick Capture', 'Pause Notifications', 'Quit']
      .every((label) => trayMenuLabels.includes(label)),
    globalShortcutRegistered: quickCaptureShortcutRegistered,
  };
}

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 350,
    minHeight: 600,
    frame: false,
    backgroundColor: '#060913',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && db.getDesktopSettings().minimizeToTray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', true);
  });

  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', false);
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  const verifyArg = process.argv.find((a) => a.startsWith('--verify-dir='));
  const devUrl = process.env.VITE_DEV_SERVER_URL || (process.argv.includes('--dev') ? 'http://localhost:5173' : null);
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  if (verifyArg) {
    const fs = require('fs');
    const outDir = verifyArg.split('=')[1];
    fs.mkdirSync(outDir, { recursive: true });
    const consoleErrors = [];
    mainWindow.webContents.on('console-message', (event) => {
      if (event.level >= 3) consoleErrors.push(event.message);
    });
    mainWindow.webContents.once('did-finish-load', async () => {
      try {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const waitForPage = async (script, timeout = 15_000) => {
        const deadline = Date.now() + timeout;
        do {
          if (await mainWindow.webContents.executeJavaScript(script)) return true;
          await wait(300);
        } while (Date.now() < deadline);
        return false;
      };
      const startupLoaderWorks = await mainWindow.webContents.executeJavaScript(`
        Boolean(document.querySelector('main[role="status"][aria-busy="true"]') &&
          document.body.textContent.includes('Preparing your workspace'))
      `);
      await wait(900);
      const widths = [350, 375, 390, 430, 768, 1024, 1280, 1440, 1920];
      const report = [];
      const views = [
        ['home', 'Home'],
        ['tasks', 'Tasks'],
        ['projects', 'Projects'],
        ['memory', 'Memory'],
        ['reminders', 'Reminders'],
        ['vault', 'Vault'],
        ['workspaces', 'Workspaces'],
        ['automations', 'Automations'],
        ['insights', 'Weekly Insights'],
        ['app-launcher', 'App Launcher'],
        ['system-monitor', 'System Monitor'],
        ['bios', 'BIOS & Firmware'],
        ['settings', 'Settings'],
      ];
      let storageFeatureUiWorks = false;
      let biosInfoUiWorks = false;
      let batteryHealthUiWorks = false;
      let workspacePresetUiWorks = false;
      let automationRulesUiWorks = false;
      let weeklyInsightsUiWorks = false;
      let appLauncherUiWorks = false;
      let apiKeyVaultUiWorks = false;
      let websiteTrackingUiWorks = false;
      let wellnessSettingsUiWorks = false;
      let themeFontPreferencesPersisted = false;
      let dashboardCardsFollowTheme = false;
      let lightThemeContrastSample = null;
      const measure = async (width, view) => {
        await wait(350);
        const result = await mainWindow.webContents.executeJavaScript(`
          (() => {
            const main = document.querySelector('main');
            return {
              width: window.innerWidth,
              documentWidth: document.documentElement.scrollWidth,
              documentClientWidth: document.documentElement.clientWidth,
              bodyWidth: document.body.clientWidth,
              rootWidth: document.getElementById('root')?.clientWidth || 0,
              mainWidth: main?.clientWidth || 0,
              mainScrollWidth: main?.scrollWidth || 0,
              mainHeight: main?.clientHeight || 0,
              mainScrollHeight: main?.scrollHeight || 0,
              homeVerticalOverflow: ${JSON.stringify(view)} === 'home' && Boolean(main && main.scrollHeight > main.clientHeight + 2),
              hasOverflow: document.documentElement.scrollWidth > window.innerWidth ||
                Boolean(main && main.scrollWidth > main.clientWidth),
              overflowNodes: window.innerWidth === 350 && ${JSON.stringify(view)} === 'home'
                ? [...document.querySelectorAll('body *')].map((element) => {
                    const rect = element.getBoundingClientRect();
                    return {
                      tag: element.tagName,
                      className: typeof element.className === 'string' ? element.className.slice(0, 100) : '',
                      width: Math.round(rect.width),
                      right: Math.round(rect.right),
                    };
                  }).filter((element) => element.width > 0 && element.right > window.innerWidth + 2)
                    .sort((a, b) => b.right - a.right).slice(0, 8)
                : [],
            };
          })()
        `);
        report.push({ requestedWidth: width, view, ...result });
      };
      for (const w of widths) {
        const h = w <= 430 ? 780 : 860;
        if (mainWindow.isMaximized()) mainWindow.unmaximize();
        mainWindow.setMinimumSize(350, 500);
        mainWindow.setContentSize(w, h);
        await wait(200);
        for (const [view, label] of views) {
          await mainWindow.webContents.executeJavaScript(`
            (() => {
              const button = [...document.querySelectorAll('button')]
                .find((item) => item.textContent.trim() === ${JSON.stringify(label)});
              if (!button) throw new Error('Verification could not find navigation: ${label}');
              button.click();
            })()
          `);
          await measure(w, view);
          if (w === 1280 && view === 'vault') {
            apiKeyVaultUiWorks = await waitForPage(
              "document.querySelector('[aria-label=\"Encrypted API keys\"]') && document.body.textContent.includes('Windows account protection')"
            );
            websiteTrackingUiWorks = await waitForPage(
              "document.body.textContent.includes('The app does not read Chrome history.')"
            );
          }
          if (w === 1280 && view === 'settings') {
            wellnessSettingsUiWorks = await waitForPage(
              "document.body.textContent.includes('Break & hydration reminders') && document.body.textContent.includes('Test sound')"
            );
          }
          if (w === 1280 && view === 'workspaces') {
            workspacePresetUiWorks = await waitForPage(
              "document.body.textContent.includes('Workspace Presets') && document.body.textContent.includes('Deep Focus')"
            );
          }
          if (w === 1280 && view === 'automations') {
            automationRulesUiWorks = await waitForPage(
              "document.body.textContent.includes('Safe Automations') && document.body.textContent.includes('Daily work briefing')"
            );
          }
          if (w === 1280 && view === 'insights') {
            weeklyInsightsUiWorks = await waitForPage(
              "document.body.textContent.includes('Weekly Insights') && document.body.textContent.includes('Daily activity')"
            );
          }
          if (w === 1280 && view === 'app-launcher') {
            appLauncherUiWorks = await waitForPage(
              "document.body.textContent.includes('App Launcher') && document.body.textContent.includes('Windows Start menu')"
            );
          }
          if (view === 'system-monitor' && w === 1280) {
            batteryHealthUiWorks = await waitForPage(`
              document.body.textContent.includes('Capacity health estimate') &&
              document.body.textContent.includes('Full charge:') &&
              document.body.textContent.includes('Design:')
            `);
            storageFeatureUiWorks = await waitForPage(`
              (() => {
                const section = document.querySelector('[aria-label="Storage cleanup and AppData usage"]');
                const cleanButton = [...(section?.querySelectorAll('button') || [])]
                  .find((button) => button.textContent.includes('Clean temporary files'));
                const storageChart = section?.querySelector('[role="img"][aria-label^="C drive"]');
                return Boolean(section && storageChart && section.textContent.includes('Largest AppData folders') && cleanButton && !cleanButton.disabled);
              })()
            `);
            if (storageFeatureUiWorks) {
              const image = await mainWindow.webContents.capturePage();
              fs.writeFileSync(path.join(outDir, 'screen-system-monitor-1280.png'), image.toPNG());
            }
          }
          if (view === 'bios' && w === 1280) {
            biosInfoUiWorks = await waitForPage(`
              document.querySelector('h1')?.textContent.trim() === 'BIOS & Firmware' &&
              document.body.textContent.includes('BIOS Console 5.0') &&
              document.body.textContent.includes('Operating system') &&
              document.body.textContent.includes('Processor') &&
              document.body.textContent.includes('Memory') &&
              document.body.textContent.includes('Graphics adapters') &&
              document.body.textContent.includes('Physical storage') &&
              !document.body.textContent.includes('Secure Boot') &&
              !document.body.textContent.includes('Trusted Platform Module')
            `);
            if (biosInfoUiWorks) {
              const image = await mainWindow.webContents.capturePage();
              fs.writeFileSync(path.join(outDir, 'screen-bios-info-1280.png'), image.toPNG());
            }
          }
          if (view === 'reminders') {
            await mainWindow.webContents.executeJavaScript(`
              [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Calendar')?.click()
            `);
            await measure(w, 'reminders-calendar');
            await mainWindow.webContents.executeJavaScript(`
              [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'List')?.click()
            `);
          }
          if (view === 'settings') {
            await mainWindow.webContents.executeJavaScript(`
              [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Theme Customizer')?.click()
            `);
            await measure(w, 'settings-theme');
            await mainWindow.webContents.executeJavaScript(`
              [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'General & Data')?.click()
            `);
          }
          if (view === 'home' && (w === 350 || w === 768 || w === 1280)) {
            const img = await mainWindow.webContents.capturePage();
            fs.writeFileSync(path.join(outDir, `screen-home-${w}.png`), img.toPNG());
          }
        }
      }
      await mainWindow.webContents.executeJavaScript(`
        [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Theme Customizer')?.click()
      `);
      await waitForPage("document.body.textContent.includes('Font Family & Size')");
      const themeControlWorked = await mainWindow.webContents.executeJavaScript(`
        (() => {
          const button = [...document.querySelectorAll('button')].find((item) => item.textContent.includes('Alpine Frost'));
          if (!button) return false;
          button.click();
          return true;
        })()
      `);
      if (themeControlWorked) {
        await wait(100);
        const fontControlWorked = await mainWindow.webContents.executeJavaScript(`
          (() => {
            const button = [...document.querySelectorAll('button')].find((item) => item.textContent.includes('JetBrains Mono'));
            if (!button) return false;
            button.click();
            return true;
          })()
        `);
        await wait(100);
        const themeFontSaved = await mainWindow.webContents.executeJavaScript(`
          (() => {
            const prefs = JSON.parse(localStorage.getItem('os-theme-customizer-prefs') || 'null');
            return ${JSON.stringify(fontControlWorked)} &&
              prefs?.themeId === 'alpine-frost' && prefs?.fontId === 'mono';
          })()
        `);
        if (themeFontSaved) {
          const reloadComplete = new Promise((resolve) => mainWindow.webContents.once('did-finish-load', resolve));
          mainWindow.webContents.reload();
          await reloadComplete;
          themeFontPreferencesPersisted = await waitForPage(`
            document.documentElement.dataset.theme === 'alpine-frost' &&
            document.documentElement.style.getPropertyValue('--os-font-family').includes('JetBrains Mono') &&
            Boolean(document.querySelector('[aria-label="Workspace Overview"] button'))
          `);
          if (themeFontPreferencesPersisted) {
            await wait(700);
            lightThemeContrastSample = await mainWindow.webContents.executeJavaScript(`
              (() => {
                const sample = (element) => {
                  if (!element) return null;
                  const style = getComputedStyle(element);
                  return {
                    text: element.textContent.trim(),
                    color: style.color,
                    background: style.backgroundColor,
                    opacity: style.opacity,
                    parentOpacity: getComputedStyle(element.parentElement).opacity,
                  };
                };
                const workspace = document.querySelector('[aria-label="Workspace Overview"]');
                return {
                  theme: document.documentElement.dataset.theme,
                  dashboardHeading: sample(document.querySelector('main h1')),
                  musicTitle: sample([...document.querySelectorAll('div')].find((item) => item.textContent.trim() === 'Relaxing Local Player')),
                  statCount: sample(workspace?.querySelector('button > div > div > div')),
                  statLabel: sample(workspace?.querySelector('button > div > div > div + div')),
                  captureTitle: sample([...document.querySelectorAll('h2')].find((item) => item.textContent.includes('Quick Capture'))),
                };
              })()
            `);
            const lightThemeImage = await mainWindow.webContents.capturePage();
            fs.writeFileSync(path.join(outDir, 'screen-home-light-1920.png'), lightThemeImage.toPNG());
            const alpineCardBackground = await mainWindow.webContents.executeJavaScript(`
              getComputedStyle(document.querySelector('[aria-label="Workspace Overview"] button')).backgroundImage
            `);
            await mainWindow.webContents.executeJavaScript(`
              [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Settings')?.click()
            `);
            await waitForPage("document.body.textContent.includes('Theme Customizer')");
            await mainWindow.webContents.executeJavaScript(`
              [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Theme Customizer')?.click()
            `);
            await waitForPage("document.body.textContent.includes('Cyber Prism')");
            await mainWindow.webContents.executeJavaScript(`
              [...document.querySelectorAll('button')].find((item) => item.textContent.includes('Cyber Prism'))?.click()
            `);
            const cyberThemeApplied = await waitForPage(
              "document.documentElement.dataset.theme === 'cyber-prism'"
            );
            await mainWindow.webContents.executeJavaScript(`
              [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Home')?.click()
            `);
            await waitForPage("document.querySelector('[aria-label=\"Workspace Overview\"] button')");
            const cyberCardBackground = await mainWindow.webContents.executeJavaScript(`
              getComputedStyle(document.querySelector('[aria-label="Workspace Overview"] button')).backgroundImage
            `);
            dashboardCardsFollowTheme = cyberThemeApplied &&
              Boolean(alpineCardBackground) &&
              Boolean(cyberCardBackground) &&
              alpineCardBackground !== cyberCardBackground;
            if (dashboardCardsFollowTheme) {
              const image = await mainWindow.webContents.capturePage();
              fs.writeFileSync(path.join(outDir, 'screen-home-themed-1920.png'), image.toPNG());
            }
          }
        }
      }
      await mainWindow.webContents.executeJavaScript(`
        [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Home')?.click()
      `);
      await mainWindow.webContents.executeJavaScript(`
        [...document.querySelectorAll('button')].find((item) => item.getAttribute('aria-label') === 'Global Quick Capture')?.click();
      `);
      await wait(250);
      const quickCaptureWorks = await mainWindow.webContents.executeJavaScript(
        'Boolean([...document.querySelectorAll("input")].find((input) => input.placeholder.includes("Title (optional")))'
      );
      await mainWindow.webContents.executeJavaScript(`document.querySelector('button[aria-label="Close modal"]')?.click()`);
      await mainWindow.webContents.executeJavaScript(`
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
      `);
      await wait(250);
      const globalSearchWorks = await mainWindow.webContents.executeJavaScript(
        'Boolean(document.querySelector(\'input[placeholder^="Search tasks, memories"]\'))'
      );
      await mainWindow.webContents.executeJavaScript(`
        [...document.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Esc')?.click()
      `);
      await mainWindow.webContents.executeJavaScript(`
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, shiftKey: true, bubbles: true }));
      `);
      await wait(250);
      const commandCenterWorks = await mainWindow.webContents.executeJavaScript(
        'Boolean(document.querySelector(\'[role="dialog"][aria-label="Command Center"]\'))'
      );
      await mainWindow.webContents.executeJavaScript(`
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      `);
      await wait(200);
      await mainWindow.webContents.executeJavaScript(`
        document.querySelector('button[aria-label="Notifications and upcoming reminders"]')?.click()
      `);
      await wait(200);
      const notificationCenterWorks = await mainWindow.webContents.executeJavaScript(
        "document.body.textContent.includes('Recent alerts') && document.body.textContent.includes('Upcoming reminders')"
      );
      await mainWindow.webContents.executeJavaScript(`
        document.querySelector('button[aria-label="Notifications and upcoming reminders"]')?.click()
      `);
      await mainWindow.webContents.executeJavaScript(`
        document.querySelector('button[title="Smart Focus & Daily Briefing"]')?.click()
      `);
      await wait(250);
      const focusTimerUiWorks = await mainWindow.webContents.executeJavaScript(`
        [...document.querySelectorAll('button')].some((button) => button.textContent.trim() === '25 min') &&
        [...document.querySelectorAll('button')].some((button) => button.textContent.trim() === '50 min') &&
        Boolean(document.querySelector('select[aria-label="Link focus session to a task"]'))
      `);
      const dashboardFeatures = await mainWindow.webContents.executeJavaScript(`
        ({
          progressRing: Boolean(document.querySelector('svg[viewBox="0 0 80 80"]')),
          musicPlayer: Boolean(document.querySelector('button[aria-label="Previous track"]')),
        })
      `);
      const systemMonitorSnapshot = await mainWindow.webContents.executeJavaScript(
        'window.osApi.systemMonitor.getSnapshot()'
      );
      const protectedSystemProcessRefused = await mainWindow.webContents.executeJavaScript(
        'window.osApi.systemMonitor.endProcess(4).then(() => false, () => true)'
      );
      const storageOverview = await mainWindow.webContents.executeJavaScript(
        'window.osApi.storage.getOverview()'
      );
      const biosSnapshot = await mainWindow.webContents.executeJavaScript(
        'window.osApi.bios.getInfo()'
      );
      const biosRefreshWorks = await mainWindow.webContents.executeJavaScript(
        'window.osApi.bios.refreshInfo().then(info => Boolean(info.bios?.manufacturer && info.bios?.version), () => false)'
      );
      const launcherApps = await mainWindow.webContents.executeJavaScript(
        'window.osApi.appLauncher.list(true)'
      );
      const appLauncherRejectedUnknownId = await mainWindow.webContents.executeJavaScript(
        'window.osApi.appLauncher.launch("__phase6-not-installed__").then(() => false, () => true)'
      );
      const databaseChecks = await runVerificationDatabaseChecks();
      fs.writeFileSync(
        path.join(outDir, 'verify-report.json'),
        JSON.stringify({
          report,
          quickCaptureWorks,
          globalSearchWorks,
          commandCenterWorks,
          notificationCenterWorks,
          focusTimerUiWorks,
          startupLoaderWorks,
          dashboardFeatures,
          workspacePresetUiWorks,
          automationRulesUiWorks,
          weeklyInsightsUiWorks,
          appLauncher: {
            uiWorks: appLauncherUiWorks,
            listedApps: launcherApps.length,
            rejectsUnknownAppId: appLauncherRejectedUnknownId,
          },
          vault: {
            apiKeyUiWorks: apiKeyVaultUiWorks,
            websiteTrackingUiWorks,
          },
          wellnessSettingsUiWorks,
          themeFontPreferencesPersisted,
          dashboardCardsFollowTheme,
          lightThemeContrastSample,
          systemMonitor: {
            processCount: systemMonitorSnapshot.processes.length,
            diskCount: systemMonitorSnapshot.disks.length,
            networkAdapterCount: systemMonitorSnapshot.network.length,
            batteryCount: systemMonitorSnapshot.batteries.length,
            batteryHealthUiWorks,
            batteryCapacity: systemMonitorSnapshot.batteries.map((battery) => ({
              designCapacity: battery.designCapacity,
              fullChargeCapacity: battery.fullChargeCapacity,
            })),
            startupEntryCount: systemMonitorSnapshot.startup.length,
            protectedSystemProcessRefused,
          },
          storageTools: {
            uiWorks: storageFeatureUiWorks,
            tempRootsFound: storageOverview.temporary.roots.length,
            tempEstimateBytes: storageOverview.temporary.sizeBytes,
            tempFileCount: storageOverview.temporary.fileCount,
            appDataAreasFound: storageOverview.appData.length,
            appDataScanComplete: storageOverview.appData.every((area) => area.complete),
          },
          biosInfo: {
            uiWorks: biosInfoUiWorks,
            refreshWorks: biosRefreshWorks,
            manufacturerReported: Boolean(biosSnapshot.bios?.manufacturer),
            versionReported: Boolean(biosSnapshot.bios?.version),
            operatingSystemReported: Boolean(biosSnapshot.os?.name && biosSnapshot.os?.version),
            processorCount: Array.isArray(biosSnapshot.processors) ? biosSnapshot.processors.length : 0,
            installedMemoryBytes: Number(biosSnapshot.memory?.installedBytes) || 0,
            graphicsAdapterCount: Array.isArray(biosSnapshot.graphics) ? biosSnapshot.graphics.length : 0,
            physicalDriveCount: Array.isArray(biosSnapshot.storage) ? biosSnapshot.storage.length : 0,
            restrictedSecurityChecksRemoved: !Object.hasOwn(biosSnapshot, 'secureBootEnabled') &&
              !Object.hasOwn(biosSnapshot, 'tpm'),
          },
          consoleErrors,
          databaseChecks,
        }, null, 2)
      );
      app.quit();
      } catch (error) {
        console.error('Electron verification failed:', error);
        fs.writeFileSync(
          path.join(outDir, 'verify-report.json'),
          JSON.stringify({ verificationError: error.message, consoleErrors }, null, 2)
        );
        app.exit(1);
      }
    });
  }
}

function registerIpcHandlers() {
  ipcMain.handle('window:minimize', () => {
    mainWindow?.minimize();
  });

  ipcMain.handle('window:maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });

  ipcMain.handle('window:close', () => {
    mainWindow?.close();
  });

  ipcMain.handle('window:isMaximized', () => {
    return mainWindow ? mainWindow.isMaximized() : false;
  });

  ipcMain.handle('db:getDashboard', () => db.getDashboardData());
  ipcMain.handle('db:toggleTask', validated(validators.idSchema, (id) => {
    const data = db.toggleTask(id);
    const task = data.tasks.find((entry) => entry.id === id);
    if (task?.completed && db.getAutomationSettings().taskCompletionNotifications) {
      showDesktopNotification('automation', 'Task completed', task.title);
    }
    return data;
  }));
  ipcMain.handle('db:updateTask', validated(validators.taskUpdateSchema, (p) => db.updateTask(p)));
  ipcMain.handle('db:deleteTask', validated(validators.idSchema, (id) => db.deleteTask(id)));
  ipcMain.handle('db:createTask', validated(validators.taskCreateSchema, (p) => db.createTask(p)));

  ipcMain.handle('db:createProject', validated(validators.projectCreateSchema, (p) => db.createProject(p)));
  ipcMain.handle('db:updateProject', validated(validators.projectUpdateSchema, (p) => db.updateProject(p)));
  ipcMain.handle('db:deleteProject', validated(validators.idSchema, (id) => db.deleteProject(id)));

  ipcMain.handle('db:createMemory', validated(validators.memoryCreateSchema, (p) => db.createMemory(p)));
  ipcMain.handle('db:updateMemory', validated(validators.memoryUpdateSchema, (p) => db.updateMemory(p)));
  ipcMain.handle('db:togglePinMemory', validated(validators.idSchema, (id) => db.togglePinMemory(id)));
  ipcMain.handle('db:toggleArchiveMemory', validated(validators.idSchema, (id) => db.toggleArchiveMemory(id)));
  ipcMain.handle('db:deleteMemory', validated(validators.idSchema, (id) => db.deleteMemory(id)));

  ipcMain.handle('db:createNote', validated(validators.noteCreateSchema, (p) => db.createNote(p)));
  ipcMain.handle('db:updateNote', validated(validators.noteUpdateSchema, (p) => db.updateNote(p)));
  ipcMain.handle('db:togglePinNote', validated(validators.idSchema, (id) => db.togglePinNote(id)));
  ipcMain.handle('db:toggleArchiveNote', validated(validators.idSchema, (id) => db.toggleArchiveNote(id)));
  ipcMain.handle('db:deleteNote', validated(validators.idSchema, (id) => db.deleteNote(id)));

  ipcMain.handle('db:addMemoryCategory', validated(validators.idSchema, (name) => db.addMemoryCategory(name)));
  ipcMain.handle('db:searchKnowledgeFts', validated(validators.ftsSearchSchema, (p) => db.searchKnowledgeFts(p)));

  ipcMain.handle('db:createReminder', validated(validators.reminderCreateSchema, (p) => db.createReminder(p)));
  ipcMain.handle('db:toggleReminder', validated(validators.idSchema, (id) => db.toggleReminder(id)));
  ipcMain.handle('db:snoozeReminder', (_event, id, label) => {
    const cleanId = validators.idSchema.parse(id);
    return db.snoozeReminder(cleanId, label);
  });
  ipcMain.handle('db:deleteReminder', validated(validators.idSchema, (id) => db.deleteReminder(id)));
  ipcMain.handle('db:getCalendarItems', validated(validators.calendarRangeSchema, (range) => db.getCalendarItems(range.startDate, range.endDate)));
  ipcMain.handle('db:getTodayWorkHistory', () => db.getTodayWorkHistory());
  ipcMain.handle('db:getWeeklyWorkHistory', () => db.getWeeklyWorkHistory());
  ipcMain.handle('db:logFocusSession', validated(validators.focusSessionSchema, (payload) => db.logFocusSession(payload)));
  ipcMain.handle('db:getDesktopSettings', () => db.getDesktopSettings());
  ipcMain.handle('db:saveDesktopSettings', validated(validators.desktopSettingsSchema, (settings) => {
    const saved = db.saveDesktopSettings(settings);
    updateTrayMenu();
    return saved;
  }));
  ipcMain.handle('db:getWellnessSettings', () => db.getWellnessSettings());
  ipcMain.handle('db:saveWellnessSettings', validated(validators.wellnessSettingsSchema, (settings) => {
    const saved = db.saveWellnessSettings(settings);
    checkWellnessReminders();
    return saved;
  }));
  ipcMain.handle('db:getAutomationSettings', () => db.getAutomationSettings());
  ipcMain.handle('db:saveAutomationSettings', validated(validators.automationSettingsSchema, (settings) => {
    const saved = db.saveAutomationSettings(settings);
    checkAutomationSchedules();
    return saved;
  }));
  ipcMain.handle('db:getWorkspaceSettings', () => db.getWorkspaceSettings());
  ipcMain.handle('db:saveWorkspaceSettings', validated(validators.workspaceSettingsSchema, (settings) => db.saveWorkspaceSettings(settings)));
  ipcMain.handle('db:getRecentNotifications', validated(validators.recentNotificationsLimitSchema, (limit) => db.getRecentNotifications(limit)));
  ipcMain.handle('db:markNotificationRead', validated(validators.idSchema, (id) => db.markNotificationRead(id)));
  ipcMain.handle('db:markAllNotificationsRead', () => db.markAllNotificationsRead());
  ipcMain.handle('db:clearNotifications', () => db.clearNotificationHistory());
  ipcMain.handle('db:listBackups', () => db.listBackups());
  ipcMain.handle('db:restoreBackup', validated(validators.backupNameSchema, async (name) => {
    const data = await db.restoreBackup(name);
    updateTrayMenu();
    return data;
  }));

  ipcMain.handle('db:createVaultItem', validated(validators.vaultCreateSchema, (p) => db.createVaultItem(p)));
  ipcMain.handle('db:deleteVaultItem', validated(validators.idSchema, (id) => db.deleteVaultItem(id)));
  ipcMain.handle('db:listVaultSecrets', () => ({
    encryptionAvailable: safeStorage.isEncryptionAvailable(),
    secrets: db.listVaultSecrets(),
  }));
  ipcMain.handle('db:createVaultSecret', validated(validators.vaultSecretCreateSchema, (payload) => {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error('Windows secure storage is unavailable; the API key was not saved.');
    }
    const ciphertext = safeStorage.encryptString(payload.secret);
    return db.createVaultSecret({ ...payload, ciphertext });
  }));
  ipcMain.handle('db:copyVaultSecret', validated(validators.idSchema, (id) => {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error('Windows secure storage is unavailable; the API key cannot be decrypted.');
    }
    const ciphertext = db.getVaultSecretCiphertext(id);
    if (!ciphertext) throw new Error('The saved API key was not found.');
    const secret = safeStorage.decryptString(ciphertext);
    clipboard.writeText(secret);
    const clearTimer = setTimeout(() => {
      if (clipboard.readText() === secret) clipboard.clear();
    }, 30_000);
    clearTimer.unref?.();
    return true;
  }));
  ipcMain.handle('db:deleteVaultSecret', validated(validators.idSchema, (id) => db.deleteVaultSecret(id)));
  ipcMain.handle('db:searchAll', (_event, query) => db.searchAll(String(query || '')));
  ipcMain.handle('db:getMusicPrefs', () => db.getMusicPrefs());
  ipcMain.handle('db:saveMusicPrefs', (_event, prefs) => db.saveMusicPrefs(prefs));
  ipcMain.handle('db:getTodayProgress', () => db.getTodayProgress());
  ipcMain.handle('db:saveTodayProgress', (_event, pct) => db.saveTodayProgress(pct));
  ipcMain.handle('db:backup', () => db.backupDatabase('manual'));

  ipcMain.handle('db:exportJson', async () => {
    const data = db.exportAllJson();
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Operating System Data',
      defaultPath: `operating-system-export-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (canceled || !filePath) return { canceled: true };
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return { canceled: false, filePath };
  });

  ipcMain.handle('db:importJson', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Operating System Backup',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (canceled || !filePaths?.[0]) return { canceled: true };
    const raw = fs.readFileSync(filePaths[0], 'utf8');
    const parsed = JSON.parse(raw);
    const dashboard = db.importAllJson(parsed);
    return { canceled: false, dashboard };
  });

  ipcMain.handle('system:pickFile', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Select File for Personal Vault',
      properties: ['openFile'],
    });
    if (canceled || !filePaths?.[0]) return null;
    return filePaths[0];
  });

  ipcMain.handle('system:openVaultTarget', async (_event, target) => {
    const clean = String(target || '').trim();
    if (!clean) return false;
    if (/^https?:\/\//i.test(clean)) {
      await shell.openExternal(clean);
      return true;
    }
    if (fs.existsSync(clean)) {
      await shell.openPath(clean);
      return true;
    }
    return false;
  });

  ipcMain.handle('system:notify', (_event, title, body) => {
    if (db.getDesktopSettings().notificationsPaused) return false;
    return showDesktopNotification(
      'app',
      String(title || 'Operating System'),
      String(body || '')
    );
  });
  ipcMain.handle('system:openVaultItem', validated(validators.idSchema, async (id) => {
    const item = db.getVaultItemById(id);
    if (!item || !item.url_or_path) throw new Error('The saved Vault item has no target.');
    if (fs.existsSync(item.url_or_path)) {
      const openError = await shell.openPath(item.url_or_path);
      if (openError) throw new Error(openError);
      return { opened: true };
    }
    if (item.item_type === 'link') {
      await openInChrome(item.url_or_path);
      return { opened: true, dashboard: db.recordWebsiteLaunch(id) };
    }
    throw new Error('The saved file could not be found.');
  }));
  ipcMain.handle('system:apps:list', validated(validators.appListRefreshSchema, (forceRefresh) => appLauncher.listApps(forceRefresh)));
  ipcMain.handle('system:apps:launch', validated(validators.appIdSchema, (appId) => appLauncher.launchApp(appId)));
  ipcMain.handle('system-monitor:getSnapshot', () => {
    const protectedPids = app.getAppMetrics().map((metric) => metric.pid);
    return systemMonitor.getSnapshot(protectedPids);
  });
  ipcMain.handle('system-monitor:endProcess', validated(validators.processIdSchema, (pid) => {
    const protectedPids = app.getAppMetrics().map((metric) => metric.pid);
    return systemMonitor.endProcess(pid, protectedPids);
  }));
  ipcMain.handle('system-bios:getInfo', () => biosInfo.getBiosInfo());
  ipcMain.handle('system-bios:refreshInfo', () => biosInfo.refreshBiosInfo());
  ipcMain.handle('storage:getOverview', () => storageManager.getStorageOverview());
  ipcMain.handle('storage:refreshOverview', () => storageManager.refreshStorageOverview());
  ipcMain.handle('storage:cleanTemp', async () => {
    const preview = await storageManager.getTempOverview();
    if (preview.roots.length === 0) {
      throw new Error('No safe temporary folders were found to clean.');
    }
    const roots = preview.roots.map((root) => root.label).join(', ');
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: 'Clean temporary files?',
      buttons: ['Cancel', 'Clean temporary files'],
      defaultId: 0,
      cancelId: 0,
      message: `Remove temporary files from ${roots}?`,
      detail: `Estimated space: ${formatBytes(preview.sizeBytes)}${preview.complete ? '' : ' (partial estimate)'}. Only the listed Temp folders are affected; AppData is not deleted. Files in use and links are skipped.`,
    });
    if (result.response !== 1) return { canceled: true };
    return storageManager.cleanTempFiles();
  });

  ipcMain.handle('system:pickAudioFiles', async () => {
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Select Local Relaxing Audio Files',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Audio Files', extensions: ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'webm'] }],
    });
    if (canceled || !filePaths?.length) return [];
    return scanAudioFiles(filePaths);
  });

  ipcMain.handle('system:pickAudioFolder', async () => {
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Select Local Music Folder',
      properties: ['openDirectory'],
    });
    if (canceled || !filePaths?.[0]) return [];
    try {
      const entries = fs.readdirSync(filePaths[0]).map((name) => path.join(filePaths[0], name));
      return scanAudioFiles(entries);
    } catch {
      return [];
    }
  });

  ipcMain.handle('db:listCodeSnippets', () => db.listCodeSnippets());
  ipcMain.handle('db:createCodeSnippet', validated(validators.codeSnippetCreateSchema, (p) => db.createCodeSnippet(p)));
  ipcMain.handle('db:updateCodeSnippet', validated(validators.codeSnippetUpdateSchema, (p) => db.updateCodeSnippet(p)));
  ipcMain.handle('db:togglePinCodeSnippet', validated(validators.idSchema, (id) => db.togglePinCodeSnippet(id)));
  ipcMain.handle('db:deleteCodeSnippet', validated(validators.idSchema, (id) => db.deleteCodeSnippet(id)));
  ipcMain.handle('system:readClipboard', () => clipboard.readText());
  ipcMain.handle('system:writeClipboard', (_event, text) => {
    clipboard.writeText(String(text ?? ''));
    return true;
  });

  // Vault Windows Hello & PIN Security
  ipcMain.handle('vault:security:getStatus', async () => {
    const settings = db.getVaultSecuritySettings();
    const hello = await windowsHello.checkAvailability();
    return {
      ...settings,
      windowsHelloAvailable: hello.available,
      windowsHelloStatus: hello.status,
    };
  });

  ipcMain.handle('vault:security:unlockWindowsHello', async () => {
    return windowsHello.requestVerification('Unlock Operating System Personal Vault');
  });

  ipcMain.handle('vault:security:setPin', validated(validators.vaultPinSchema, (pin) => {
    const hash = windowsHello.hashPin(pin);
    return db.saveVaultPinHash(hash);
  }));

  ipcMain.handle('vault:security:verifyPin', validated(validators.vaultPinSchema, (pin) => {
    const stored = db.getVaultPinHash();
    return { verified: windowsHello.verifyPinHash(pin, stored) };
  }));

  ipcMain.handle('vault:security:setApiPassphrase', validated(validators.vaultApiPassphraseSchema, (pass) => {
    const hash = windowsHello.hashPin(pass);
    return db.saveVaultApiPassphraseHash(hash);
  }));

  ipcMain.handle('vault:security:verifyApiPassphrase', validated(validators.vaultApiPassphraseSchema, (pass) => {
    const stored = db.getVaultApiPassphraseHash();
    return { verified: windowsHello.verifyPinHash(pass, stored) };
  }));

  ipcMain.handle('vault:security:saveSettings', validated(validators.vaultSecuritySettingsSchema, (payload) => {
    return db.saveVaultSecuritySettings(payload);
  }));

  // Vault Project Code Archives
  ipcMain.handle('vault:archives:list', () => db.listVaultArchives());

  ipcMain.handle('vault:archives:pickFolder', async () => {
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Select Project Folder to Archive',
      properties: ['openDirectory', 'multiSelections'],
    });
    return canceled ? [] : filePaths;
  });

  ipcMain.handle('vault:archives:pickFiles', async () => {
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Select Code Files to Archive',
      properties: ['openFile', 'multiSelections'],
    });
    return canceled ? [] : filePaths;
  });

  ipcMain.handle('vault:archives:create', validated(validators.vaultArchiveCreateSchema, async (payload) => {
    const result = await vaultArchives.createVaultArchive(payload);
    return db.createVaultArchiveRecord({
      title: payload.title,
      format: payload.format,
      ...result,
    });
  }));

  ipcMain.handle('vault:archives:extract', validated(validators.idSchema, async (id) => {
    const row = db.getVaultArchiveById(id);
    if (!row) throw new Error('Archive not found.');
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Select Destination Folder to Extract Project',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (canceled || !filePaths?.[0]) return { canceled: true };
    const destDir = await vaultArchives.extractVaultArchive(row, filePaths[0]);
    return { canceled: false, destDir };
  }));

  ipcMain.handle('vault:archives:export', validated(validators.idSchema, async (id) => {
    const row = db.getVaultArchiveById(id);
    if (!row || !fs.existsSync(row.archive_path)) throw new Error('Archive file not found.');
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: 'Save Archive Copy',
      defaultPath: path.basename(row.archive_path),
    });
    if (canceled || !filePath) return { canceled: true };
    fs.copyFileSync(row.archive_path, filePath);
    return { canceled: false, filePath };
  }));

  ipcMain.handle('vault:archives:delete', validated(validators.idSchema, (id) => {
    return db.deleteVaultArchiveRecord(id);
  }));

  ipcMain.handle('db:importVaultPaths', validated(validators.vaultImportPathsSchema, (sourcePaths) => {
    const { files, skippedCount } = vaultArchives.collectFilesFromSources(sourcePaths, true, true);
    const result = db.importVaultFiles(files);
    return {
      ...result,
      skippedCount,
    };
  }));

  ipcMain.handle('db:deleteVaultFolder', validated(validators.vaultFolderNameSchema, (folderName) => {
    return db.deleteVaultFolder(folderName);
  }));

  ipcMain.handle('vault:storage:getInfo', () => db.getVaultStorageInfo());

  ipcMain.handle('vault:storage:chooseFolder', async () => {
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Choose Vault Storage Folder (e.g. D:\\VaultFiles)',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (canceled || !filePaths?.[0]) return { canceled: true };
    const chosen = path.join(filePaths[0], 'OperatingSystemVault');
    const result = db.moveVaultStoragePath(chosen);
    return { canceled: false, ...result };
  });

  ipcMain.handle('system:revealFile', (_event, filePath) => {
    const clean = String(filePath || '').trim();
    if (!clean || !fs.existsSync(clean)) throw new Error('File not found on disk.');
    shell.showItemInFolder(clean);
    return true;
  });

  ipcMain.handle('system:saveFileCopy', async (_event, filePath) => {
    const clean = String(filePath || '').trim();
    if (!clean || !fs.existsSync(clean)) throw new Error('File not found on disk.');
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const { canceled, filePath: destPath } = await dialog.showSaveDialog(win, {
      title: 'Share / Save File Copy',
      defaultPath: path.basename(clean),
    });
    if (canceled || !destPath) return { canceled: true };
    fs.copyFileSync(clean, destPath);
    return { canceled: false, filePath: destPath };
  });

  ipcMain.handle('vault:shareFolderZip', async (_event, payload) => {
    const folderName = String(payload?.folderName || 'vault-folder').trim();
    const filePaths = Array.isArray(payload?.filePaths) ? payload.filePaths.filter((p) => p && fs.existsSync(p)) : [];
    if (filePaths.length === 0) throw new Error('No existing files found in this folder to share.');
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const safeName = folderName.replace(/[^a-z0-9-_ ]+/gi, '-').trim() || 'vault-folder';
    const { canceled, filePath: destPath } = await dialog.showSaveDialog(win, {
      title: `Share "${folderName}" as ZIP`,
      defaultPath: `${safeName}.zip`,
      filters: [{ name: 'ZIP Archive', extensions: ['zip'] }],
    });
    if (canceled || !destPath) return { canceled: true };
    const created = await vaultArchives.createVaultArchive({
      title: folderName,
      sourcePaths: filePaths,
      format: 'zip',
      respectGitignore: true,
      excludeNodeModules: true,
    });
    fs.copyFileSync(created.archivePath, destPath);
    if (fs.existsSync(created.archivePath)) fs.unlinkSync(created.archivePath);
    shell.showItemInFolder(destPath);
    return { canceled: false, filePath: destPath };
  });

  ipcMain.handle('system:shareTarget', async (_event, payload) => {
    const channel = String(payload?.channel || 'whatsapp');
    const title = String(payload?.title || 'Shared from Operating System').trim();
    const urlOrPath = String(payload?.urlOrPath || '').trim();
    const filePaths = Array.isArray(payload?.filePaths)
      ? payload.filePaths.filter((p) => p && fs.existsSync(p))
      : urlOrPath && fs.existsSync(urlOrPath)
        ? [urlOrPath]
        : [];
    const isWebLink = /^https?:\/\//i.test(urlOrPath);

    let fileToCopy = null;
    if (filePaths.length === 1 && !fs.lstatSync(filePaths[0]).isDirectory()) {
      fileToCopy = filePaths[0];
    } else if (filePaths.length > 0) {
      const created = await vaultArchives.createVaultArchive({
        title,
        sourcePaths: filePaths,
        format: 'zip',
        respectGitignore: true,
        excludeNodeModules: true,
      });
      fileToCopy = created.archivePath;
    }

    if (fileToCopy && ['whatsapp', 'email', 'gmail', 'telegram', 'copy-file'].includes(channel)) {
      await new Promise((resolve) => {
        const safePath = fileToCopy.replace(/'/g, "''");
        const ps = `Set-Clipboard -Path '${safePath}'`;
        const encoded = Buffer.from(ps, 'utf16le').toString('base64');
        execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], { windowsHide: true, timeout: 10_000 }, () => resolve());
      });
    } else if (isWebLink && channel === 'copy-file') {
      clipboard.writeText(urlOrPath);
    }

    const shareText = isWebLink
      ? `${title}\n${urlOrPath}`
      : `${title}${fileToCopy ? ' (File copied to clipboard — press Ctrl+V to paste/attach)' : ''}`;

    if (channel === 'whatsapp') {
      await shell.openExternal(`https://wa.me/?text=${encodeURIComponent(shareText)}`);
    } else if (channel === 'email') {
      await shell.openExternal(`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(shareText)}`);
    } else if (channel === 'gmail') {
      await shell.openExternal(`https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(title)}&body=${encodeURIComponent(shareText)}`);
    } else if (channel === 'telegram') {
      await shell.openExternal(`https://t.me/share/url?url=${encodeURIComponent(isWebLink ? urlOrPath : 'https://github.com/sickykumar/my-operating-system-app')}&text=${encodeURIComponent(shareText)}`);
    }

    return {
      ok: true,
      copiedFile: Boolean(fileToCopy),
      message: fileToCopy
        ? 'File copied to clipboard — press Ctrl+V to paste directly!'
        : 'Opened share target.',
    };
  });

  // Local AI Copilot (100% localhost)
  ipcMain.handle('localAi:getConfig', () => db.getLocalAiConfig());
  ipcMain.handle('localAi:saveConfig', (_event, config) => db.saveLocalAiConfig(config));
  ipcMain.handle('localAi:listModels', (_event, config) => localAi.listLocalModels(config || {}));
  ipcMain.handle('localAi:chat', (_event, payload) => localAi.chatWithLocalAi(payload || {}));

  // Duplicate Finder & Bulk Renamer
  ipcMain.handle('fileTools:pickFolder', async () => {
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Select Folder',
      properties: ['openDirectory'],
    });
    return canceled || !filePaths?.[0] ? null : filePaths[0];
  });
  ipcMain.handle('fileTools:findDuplicates', (_event, folderPath) => fileTools.findDuplicates(folderPath));
  ipcMain.handle('fileTools:trashFiles', (_event, filePaths) => fileTools.trashFiles(filePaths));
  ipcMain.handle('fileTools:listForRename', (_event, folderPath) => fileTools.listFilesForRename(folderPath));
  ipcMain.handle('fileTools:applyRename', (_event, ops) => fileTools.applyBulkRename(ops));

  // Active App Screen-Time Tracker
  ipcMain.handle('screenTime:getStats', (_event, days) => db.getScreenTimeStats(Number(days) || 7));
  ipcMain.handle('screenTime:setEnabled', (_event, enabled) => db.setScreenTimeEnabled(Boolean(enabled)));
  ipcMain.handle('screenTime:clear', () => db.clearScreenTime());

  // Multi-API AI Gateway with Auto-Failover
  ipcMain.handle('ai:listProfiles', () => db.listAiProfiles());
  ipcMain.handle('ai:saveProfile', (_event, payload) => db.saveAiProfile(payload || {}));
  ipcMain.handle('ai:deleteProfile', validated(validators.idSchema, (id) => db.deleteAiProfile(id)));
  ipcMain.handle('ai:moveProfile', (_event, id, direction) => db.moveAiProfile(String(id || ''), String(direction || 'down')));
  ipcMain.handle('ai:testProfile', async (_event, payload) => {
    const raw = db.getRawAiProfiles();
    const existing = payload?.id ? raw.find((p) => p.id === payload.id) : null;
    const target = {
      ...(existing || {}),
      ...(payload || {}),
      apiKey: payload?.apiKey && String(payload.apiKey).trim() ? String(payload.apiKey).trim() : (existing?.apiKey || ''),
    };
    return aiGateway.testProfile(target);
  });
  ipcMain.handle('ai:fetchModels', (_event, payload) => aiGateway.fetchModels(payload || {}));
  ipcMain.handle('ai:chat', async (_event, payload) => {
    const profiles = db.getRawAiProfiles();
    const messages = Array.isArray(payload?.messages) ? payload.messages : [];
    return aiGateway.chatWithFailover(profiles, messages);
  });

  // App Startup Lock (Windows Hello / PIN)
  ipcMain.handle('appLock:getStatus', async () => {
    const settings = db.getAppLockSettings();
    const hello = await windowsHello.checkAvailability();
    return {
      ...settings,
      windowsHelloAvailable: hello.available,
    };
  });
  ipcMain.handle('appLock:setEnabled', (_event, enabled) => db.saveAppLockSettings({ enabled: Boolean(enabled) }));
  ipcMain.handle('appLock:setPin', validated(validators.vaultPinSchema, (pin) => {
    return db.saveAppLockPinHash(windowsHello.hashPin(pin));
  }));
  ipcMain.handle('appLock:verifyPin', validated(validators.vaultPinSchema, (pin) => {
    return { verified: windowsHello.verifyPinHash(pin, db.getAppLockPinHash()) };
  }));
  ipcMain.handle('appLock:unlockWindowsHello', () => windowsHello.requestVerification('Unlock Operating System'));
}

const IMAGE_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
};

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'os-audio',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
  {
    scheme: 'os-vault-file',
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
]);

const AUDIO_MIME = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.webm': 'audio/webm',
};

app.whenReady().then(() => {
  protocol.handle('os-vault-file', (request) => {
    const reqUrl = new URL(request.url);
    const filePath = reqUrl.searchParams.get('path') || '';
    const ext = path.extname(filePath).toLowerCase();
    const mime = IMAGE_MIME[ext];
    if (!filePath || !mime || !fs.existsSync(filePath)) {
      return new Response('Not Found', { status: 404 });
    }
    return net.fetch(pathToFileURL(filePath).toString());
  });

  protocol.handle('os-audio', (request) => {
    const reqUrl = new URL(request.url);
    const filePath = reqUrl.searchParams.get('path') || '';
    const ext = path.extname(filePath).toLowerCase();
    if (!filePath || !AUDIO_EXTS.has(ext) || !fs.existsSync(filePath)) {
      return new Response('Not Found', { status: 404 });
    }

    const stat = fs.statSync(filePath);
    const total = stat.size;
    const mime = AUDIO_MIME[ext] || 'application/octet-stream';
    const rangeHeader = request.headers.get('range');

    const baseHeaders = {
      'Content-Type': mime,
      'Accept-Ranges': 'bytes',
      'Access-Control-Allow-Origin': '*',
    };

    if (rangeHeader) {
      const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
      if (match) {
        const start = Number(match[1]);
        const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
        const stream = fs.createReadStream(filePath, { start, end });
        return new Response(Readable.toWeb(stream), {
          status: 206,
          headers: {
            ...baseHeaders,
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Content-Length': String(end - start + 1),
          },
        });
      }
    }

    const stream = fs.createReadStream(filePath);
    return new Response(Readable.toWeb(stream), {
      status: 200,
      headers: {
        ...baseHeaders,
        'Content-Length': String(total),
      },
    });
  });

  db.initDatabase();
  registerIpcHandlers();
  updater.registerUpdaterIpc();
  createTray();
  createWindow();
  updater.initUpdater(() => mainWindow);
  if (app.isPackaged) {
    setTimeout(() => {
      try {
        const { autoUpdater } = require('electron-updater');
        autoUpdater.checkForUpdates().catch(() => {});
      } catch {
        // Ignore silent startup update check failure offline
      }
    }, 10_000);
  }
  reminderInterval = setInterval(checkDueReminders, 30_000);
  checkDueReminders();
  wellnessInterval = setInterval(checkWellnessReminders, WELLNESS_INTERVAL_MS);
  checkWellnessReminders();
  automationInterval = setInterval(checkAutomationSchedules, WELLNESS_INTERVAL_MS);
  checkAutomationSchedules();
  storageAlertInterval = setInterval(checkStorageAlerts, STORAGE_ALERT_INTERVAL_MS);
  checkStorageAlerts();
  screenTime.startTracker(15);
  quickCaptureShortcutRegistered = globalShortcut.register('CommandOrControl+Shift+Space', () => {
    showMainWindow();
    sendToRenderer('system:quick-capture');
  });
  if (!quickCaptureShortcutRegistered) console.error('Unable to register global Quick Capture shortcut');

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  if (reminderInterval) clearInterval(reminderInterval);
  if (wellnessInterval) clearInterval(wellnessInterval);
  if (automationInterval) clearInterval(automationInterval);
  if (storageAlertInterval) clearInterval(storageAlertInterval);
});

app.on('will-quit', () => globalShortcut.unregisterAll());

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    db.closeDatabase();
    app.quit();
  }
});
