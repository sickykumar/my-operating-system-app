const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('osApi', {
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximize: () => ipcRenderer.invoke('window:maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
    onMaximizeChange: (callback) => {
      const listener = (_event, isMaximized) => callback(isMaximized);
      ipcRenderer.on('window:maximized-changed', listener);
      return () => ipcRenderer.removeListener('window:maximized-changed', listener);
    },
    onQuickCapture: (callback) => {
      const listener = () => callback();
      ipcRenderer.on('system:quick-capture', listener);
      return () => ipcRenderer.removeListener('system:quick-capture', listener);
    },
    onNavigateReminders: (callback) => {
      const listener = () => callback();
      ipcRenderer.on('system:navigate-reminders', listener);
      return () => ipcRenderer.removeListener('system:navigate-reminders', listener);
    },
    onNavigateSystemMonitor: (callback) => {
      const listener = () => callback();
      ipcRenderer.on('system:navigate-system-monitor', listener);
      return () => ipcRenderer.removeListener('system:navigate-system-monitor', listener);
    },
    onNotificationsUpdated: (callback) => {
      const listener = () => callback();
      ipcRenderer.on('system:notifications-updated', listener);
      return () => ipcRenderer.removeListener('system:notifications-updated', listener);
    },
  },
  data: {
    getDashboard: () => ipcRenderer.invoke('db:getDashboard'),
    toggleTask: (id) => ipcRenderer.invoke('db:toggleTask', id),
    updateTask: (payload) => ipcRenderer.invoke('db:updateTask', payload),
    deleteTask: (id) => ipcRenderer.invoke('db:deleteTask', id),
    createTask: (payload) => ipcRenderer.invoke('db:createTask', payload),
    createProject: (payload) => ipcRenderer.invoke('db:createProject', payload),
    updateProject: (payload) => ipcRenderer.invoke('db:updateProject', payload),
    deleteProject: (id) => ipcRenderer.invoke('db:deleteProject', id),
    createMemory: (payload) => ipcRenderer.invoke('db:createMemory', payload),
    updateMemory: (payload) => ipcRenderer.invoke('db:updateMemory', payload),
    togglePinMemory: (id) => ipcRenderer.invoke('db:togglePinMemory', id),
    toggleArchiveMemory: (id) => ipcRenderer.invoke('db:toggleArchiveMemory', id),
    deleteMemory: (id) => ipcRenderer.invoke('db:deleteMemory', id),
    createNote: (payload) => ipcRenderer.invoke('db:createNote', payload),
    updateNote: (payload) => ipcRenderer.invoke('db:updateNote', payload),
    togglePinNote: (id) => ipcRenderer.invoke('db:togglePinNote', id),
    toggleArchiveNote: (id) => ipcRenderer.invoke('db:toggleArchiveNote', id),
    deleteNote: (id) => ipcRenderer.invoke('db:deleteNote', id),
    addMemoryCategory: (name) => ipcRenderer.invoke('db:addMemoryCategory', name),
    searchKnowledgeFts: (payload) => ipcRenderer.invoke('db:searchKnowledgeFts', payload),
    createReminder: (payload) => ipcRenderer.invoke('db:createReminder', payload),
    toggleReminder: (id) => ipcRenderer.invoke('db:toggleReminder', id),
    snoozeReminder: (id, label) => ipcRenderer.invoke('db:snoozeReminder', id, label),
    deleteReminder: (id) => ipcRenderer.invoke('db:deleteReminder', id),
    getCalendarItems: (range) => ipcRenderer.invoke('db:getCalendarItems', range),
    getTodayWorkHistory: () => ipcRenderer.invoke('db:getTodayWorkHistory'),
    getWeeklyWorkHistory: () => ipcRenderer.invoke('db:getWeeklyWorkHistory'),
    logFocusSession: (payload) => ipcRenderer.invoke('db:logFocusSession', payload),
    getDesktopSettings: () => ipcRenderer.invoke('db:getDesktopSettings'),
    saveDesktopSettings: (settings) => ipcRenderer.invoke('db:saveDesktopSettings', settings),
    getWellnessSettings: () => ipcRenderer.invoke('db:getWellnessSettings'),
    saveWellnessSettings: (settings) => ipcRenderer.invoke('db:saveWellnessSettings', settings),
    getAutomationSettings: () => ipcRenderer.invoke('db:getAutomationSettings'),
    saveAutomationSettings: (settings) => ipcRenderer.invoke('db:saveAutomationSettings', settings),
    getWorkspaceSettings: () => ipcRenderer.invoke('db:getWorkspaceSettings'),
    saveWorkspaceSettings: (settings) => ipcRenderer.invoke('db:saveWorkspaceSettings', settings),
    getRecentNotifications: (limit) => ipcRenderer.invoke('db:getRecentNotifications', limit),
    markNotificationRead: (id) => ipcRenderer.invoke('db:markNotificationRead', id),
    markAllNotificationsRead: () => ipcRenderer.invoke('db:markAllNotificationsRead'),
    clearNotifications: () => ipcRenderer.invoke('db:clearNotifications'),
    listBackups: () => ipcRenderer.invoke('db:listBackups'),
    restoreBackup: (name) => ipcRenderer.invoke('db:restoreBackup', name),
    createVaultItem: (payload) => ipcRenderer.invoke('db:createVaultItem', payload),
    importVaultPaths: (paths) => ipcRenderer.invoke('db:importVaultPaths', paths),
    deleteVaultItem: (id) => ipcRenderer.invoke('db:deleteVaultItem', id),
    deleteVaultFolder: (folderName) => ipcRenderer.invoke('db:deleteVaultFolder', folderName),
    listVaultSecrets: () => ipcRenderer.invoke('db:listVaultSecrets'),
    createVaultSecret: (payload) => ipcRenderer.invoke('db:createVaultSecret', payload),
    copyVaultSecret: (id) => ipcRenderer.invoke('db:copyVaultSecret', id),
    deleteVaultSecret: (id) => ipcRenderer.invoke('db:deleteVaultSecret', id),
    searchAll: (query) => ipcRenderer.invoke('db:searchAll', query),
    getMusicPrefs: () => ipcRenderer.invoke('db:getMusicPrefs'),
    saveMusicPrefs: (prefs) => ipcRenderer.invoke('db:saveMusicPrefs', prefs),
    getTodayProgress: () => ipcRenderer.invoke('db:getTodayProgress'),
    saveTodayProgress: (pct) => ipcRenderer.invoke('db:saveTodayProgress', pct),
    listCodeSnippets: () => ipcRenderer.invoke('db:listCodeSnippets'),
    createCodeSnippet: (payload) => ipcRenderer.invoke('db:createCodeSnippet', payload),
    updateCodeSnippet: (payload) => ipcRenderer.invoke('db:updateCodeSnippet', payload),
    togglePinCodeSnippet: (id) => ipcRenderer.invoke('db:togglePinCodeSnippet', id),
    deleteCodeSnippet: (id) => ipcRenderer.invoke('db:deleteCodeSnippet', id),
    backupDatabase: () => ipcRenderer.invoke('db:backup'),
    exportJson: () => ipcRenderer.invoke('db:exportJson'),
    importJson: () => ipcRenderer.invoke('db:importJson'),
  },
  system: {
    pickFile: () => ipcRenderer.invoke('system:pickFile'),
    pickAudioFiles: () => ipcRenderer.invoke('system:pickAudioFiles'),
    pickAudioFolder: () => ipcRenderer.invoke('system:pickAudioFolder'),
    openVaultTarget: (target) => ipcRenderer.invoke('system:openVaultTarget', target),
    openVaultItem: (id) => ipcRenderer.invoke('system:openVaultItem', id),
    notify: (title, body) => ipcRenderer.invoke('system:notify', title, body),
    readClipboard: () => ipcRenderer.invoke('system:readClipboard'),
    writeClipboard: (text) => ipcRenderer.invoke('system:writeClipboard', text),
    revealFile: (filePath) => ipcRenderer.invoke('system:revealFile', filePath),
    saveFileCopy: (filePath) => ipcRenderer.invoke('system:saveFileCopy', filePath),
    shareTarget: (payload) => ipcRenderer.invoke('system:shareTarget', payload),
    getDroppedPaths: (files) =>
      Array.from(files || [])
        .map((file) => {
          try {
            return webUtils.getPathForFile(file);
          } catch {
            return file?.path || '';
          }
        })
        .filter(Boolean),
  },
  vaultSecurity: {
    getStatus: () => ipcRenderer.invoke('vault:security:getStatus'),
    unlockWindowsHello: () => ipcRenderer.invoke('vault:security:unlockWindowsHello'),
    setPin: (pin) => ipcRenderer.invoke('vault:security:setPin', pin),
    verifyPin: (pin) => ipcRenderer.invoke('vault:security:verifyPin', pin),
    setApiPassphrase: (pass) => ipcRenderer.invoke('vault:security:setApiPassphrase', pass),
    verifyApiPassphrase: (pass) => ipcRenderer.invoke('vault:security:verifyApiPassphrase', pass),
    saveSettings: (payload) => ipcRenderer.invoke('vault:security:saveSettings', payload),
  },
  vaultArchives: {
    list: () => ipcRenderer.invoke('vault:archives:list'),
    pickFolder: () => ipcRenderer.invoke('vault:archives:pickFolder'),
    pickFiles: () => ipcRenderer.invoke('vault:archives:pickFiles'),
    create: (payload) => ipcRenderer.invoke('vault:archives:create', payload),
    extract: (id) => ipcRenderer.invoke('vault:archives:extract', id),
    exportCopy: (id) => ipcRenderer.invoke('vault:archives:export', id),
    delete: (id) => ipcRenderer.invoke('vault:archives:delete', id),
    shareFolderZip: (payload) => ipcRenderer.invoke('vault:shareFolderZip', payload),
  },
  vaultStorage: {
    getInfo: () => ipcRenderer.invoke('vault:storage:getInfo'),
    chooseFolder: () => ipcRenderer.invoke('vault:storage:chooseFolder'),
  },
  appLauncher: {
    list: (forceRefresh = false) => ipcRenderer.invoke('system:apps:list', forceRefresh),
    launch: (appId) => ipcRenderer.invoke('system:apps:launch', appId),
  },
  systemMonitor: {
    getSnapshot: () => ipcRenderer.invoke('system-monitor:getSnapshot'),
    endProcess: (pid) => ipcRenderer.invoke('system-monitor:endProcess', pid),
  },
  storage: {
    getOverview: () => ipcRenderer.invoke('storage:getOverview'),
    refreshOverview: () => ipcRenderer.invoke('storage:refreshOverview'),
    cleanTemp: () => ipcRenderer.invoke('storage:cleanTemp'),
  },
  bios: {
    getInfo: () => ipcRenderer.invoke('system-bios:getInfo'),
    refreshInfo: () => ipcRenderer.invoke('system-bios:refreshInfo'),
  },
  updater: {
    getInfo: () => ipcRenderer.invoke('updater:getInfo'),
    check: () => ipcRenderer.invoke('updater:check'),
    download: () => ipcRenderer.invoke('updater:download'),
    install: () => ipcRenderer.invoke('updater:install'),
    onStatus: (callback) => {
      const listener = (_event, payload) => callback(payload);
      ipcRenderer.on('updater:status', listener);
      return () => ipcRenderer.removeListener('updater:status', listener);
    },
  },
  localAi: {
    getConfig: () => ipcRenderer.invoke('localAi:getConfig'),
    saveConfig: (config) => ipcRenderer.invoke('localAi:saveConfig', config),
    listModels: (config) => ipcRenderer.invoke('localAi:listModels', config),
    chat: (payload) => ipcRenderer.invoke('localAi:chat', payload),
  },
  ai: {
    listProfiles: () => ipcRenderer.invoke('ai:listProfiles'),
    saveProfile: (payload) => ipcRenderer.invoke('ai:saveProfile', payload),
    deleteProfile: (id) => ipcRenderer.invoke('ai:deleteProfile', id),
    moveProfile: (id, direction) => ipcRenderer.invoke('ai:moveProfile', id, direction),
    testProfile: (payload) => ipcRenderer.invoke('ai:testProfile', payload),
    fetchModels: (payload) => ipcRenderer.invoke('ai:fetchModels', payload),
    chat: (payload) => ipcRenderer.invoke('ai:chat', payload),
  },
  fileTools: {
    pickFolder: () => ipcRenderer.invoke('fileTools:pickFolder'),
    findDuplicates: (folderPath) => ipcRenderer.invoke('fileTools:findDuplicates', folderPath),
    trashFiles: (filePaths) => ipcRenderer.invoke('fileTools:trashFiles', filePaths),
    listForRename: (folderPath) => ipcRenderer.invoke('fileTools:listForRename', folderPath),
    applyRename: (ops) => ipcRenderer.invoke('fileTools:applyRename', ops),
  },
  screenTime: {
    getStats: (days = 7) => ipcRenderer.invoke('screenTime:getStats', days),
    setEnabled: (enabled) => ipcRenderer.invoke('screenTime:setEnabled', enabled),
    clear: () => ipcRenderer.invoke('screenTime:clear'),
  },
  appLock: {
    getStatus: () => ipcRenderer.invoke('appLock:getStatus'),
    setEnabled: (enabled) => ipcRenderer.invoke('appLock:setEnabled', enabled),
    setPin: (pin) => ipcRenderer.invoke('appLock:setPin', pin),
    verifyPin: (pin) => ipcRenderer.invoke('appLock:verifyPin', pin),
    unlockWindowsHello: () => ipcRenderer.invoke('appLock:unlockWindowsHello'),
  },
});
