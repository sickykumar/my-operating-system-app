import { create } from 'zustand';

const EMPTY_DATA = {
  tasks: [],
  projects: [],
  memories: [],
  notes: [],
  reminders: [],
  vaultItems: [],
  tags: [],
  memoryCategories: ['Knowledge', 'Idea', 'Decision', 'Meeting', 'Technical', 'Reference'],
  recentSearches: [],
  counts: {
    pendingTasks: 0,
    completedTasks: 0,
    activeProjects: 0,
    memories: 0,
    notes: 0,
    reminders: 0,
    vault: 0,
  },
};

const getApi = () => (typeof window !== 'undefined' ? window.osApi : null);

export const useAppStore = create((set) => ({
  activeNav: 'home',
  mobileDrawerOpen: false,
  searchOpen: false,
  commandCenterOpen: false,
  focusOpen: false,
  focusPresetMinutes: 25,
  notificationsOpen: false,
  quickModal: null, // 'task' | 'memory' | 'note' | 'idea' | 'project' | 'reminder' | 'vault' | null
  loading: true,
  dashboard: EMPTY_DATA,
  todayProgress: null,
  lastBackup: null,
  dailyWorkHistory: { completedCount: 0, focusMinutes: 0, streak: 0 },
  desktopSettings: { minimizeToTray: false, notificationsPaused: false },
  backups: [],

  setActiveNav: (nav) => set({ activeNav: nav, mobileDrawerOpen: false }),
  setMobileDrawerOpen: (open) => set({ mobileDrawerOpen: open }),
  setSearchOpen: (open) => set({ searchOpen: open }),
  setCommandCenterOpen: (open) => set({ commandCenterOpen: open }),
  setFocusOpen: (open) => set({ focusOpen: open }),
  setFocusPresetMinutes: (minutes) => set({ focusPresetMinutes: minutes }),
  setNotificationsOpen: (open) => set({ notificationsOpen: open }),
  openQuickModal: (type) => set({ quickModal: type }),
  closeQuickModal: () => set({ quickModal: null }),
  setTodayProgress: async (pct) => {
    const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    set({ todayProgress: clamped });
    await getApi()?.data?.saveTodayProgress?.(clamped);
  },

  loadDashboard: async () => {
    const api = getApi();
    if (!api?.data) {
      set({ loading: false });
      return;
    }
    try {
      const [data, savedProg, dailyWorkHistory] = await Promise.all([
        api.data.getDashboard(),
        api.data.getTodayProgress?.() ?? Promise.resolve(null),
        api.data.getTodayWorkHistory?.() ?? Promise.resolve({ completedCount: 0, focusMinutes: 0, streak: 0 }),
      ]);
      set({
        dashboard: data,
        todayProgress: typeof savedProg === 'number' ? savedProg : null,
        dailyWorkHistory,
        loading: false,
      });
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      set({ loading: false });
      throw err;
    }
  },

  toggleTask: async (id) => {
    const data = await getApi()?.data?.toggleTask(id);
    if (data) set({ dashboard: data });
    const dailyWorkHistory = await getApi()?.data?.getTodayWorkHistory?.();
    if (dailyWorkHistory) set({ dailyWorkHistory });
  },
  updateTask: async (payload) => {
    const data = await getApi()?.data?.updateTask(payload);
    if (data) set({ dashboard: data });
  },
  deleteTask: async (id) => {
    const data = await getApi()?.data?.deleteTask(id);
    if (data) set({ dashboard: data });
  },
  createTask: async (payload) => {
    const data = await getApi()?.data?.createTask(payload);
    if (data) set({ dashboard: data, quickModal: null });
  },

  createProject: async (payload) => {
    const data = await getApi()?.data?.createProject(payload);
    if (data) set({ dashboard: data, quickModal: null });
  },
  updateProject: async (payload) => {
    const data = await getApi()?.data?.updateProject(payload);
    if (data) set({ dashboard: data });
  },
  deleteProject: async (id) => {
    const data = await getApi()?.data?.deleteProject(id);
    if (data) set({ dashboard: data });
  },

  createMemory: async (payload) => {
    const data = await getApi()?.data?.createMemory(payload);
    if (data) set({ dashboard: data, quickModal: null });
  },
  updateMemory: async (payload) => {
    const data = await getApi()?.data?.updateMemory(payload);
    if (data) set({ dashboard: data });
  },
  togglePinMemory: async (id) => {
    const data = await getApi()?.data?.togglePinMemory(id);
    if (data) set({ dashboard: data });
  },
  toggleArchiveMemory: async (id) => {
    const data = await getApi()?.data?.toggleArchiveMemory(id);
    if (data) set({ dashboard: data });
  },
  deleteMemory: async (id) => {
    const data = await getApi()?.data?.deleteMemory(id);
    if (data) set({ dashboard: data });
  },

  createNote: async (payload) => {
    const data = await getApi()?.data?.createNote(payload);
    if (data) set({ dashboard: data, quickModal: null });
  },
  updateNote: async (payload) => {
    const data = await getApi()?.data?.updateNote(payload);
    if (data) set({ dashboard: data });
  },
  togglePinNote: async (id) => {
    const data = await getApi()?.data?.togglePinNote(id);
    if (data) set({ dashboard: data });
  },
  toggleArchiveNote: async (id) => {
    const data = await getApi()?.data?.toggleArchiveNote(id);
    if (data) set({ dashboard: data });
  },
  deleteNote: async (id) => {
    const data = await getApi()?.data?.deleteNote(id);
    if (data) set({ dashboard: data });
  },

  addMemoryCategory: async (name) => {
    const data = await getApi()?.data?.addMemoryCategory(name);
    if (data) set({ dashboard: data });
  },

  searchKnowledgeFts: async (payload) => {
    const res = await getApi()?.data?.searchKnowledgeFts(payload);
    if (res?.recentSearches) {
      set((s) => ({
        dashboard: { ...s.dashboard, recentSearches: res.recentSearches },
      }));
    }
    return res;
  },

  createReminder: async (payload) => {
    const data = await getApi()?.data?.createReminder(payload);
    if (data) set({ dashboard: data, quickModal: null });
  },
  toggleReminder: async (id) => {
    const data = await getApi()?.data?.toggleReminder(id);
    if (data) set({ dashboard: data });
  },
  getCalendarItems: async (range) => getApi()?.data?.getCalendarItems?.(range),
  snoozeReminder: async (id, label) => {
    const data = await getApi()?.data?.snoozeReminder(id, label);
    if (data) set({ dashboard: data });
  },
  deleteReminder: async (id) => {
    const data = await getApi()?.data?.deleteReminder(id);
    if (data) set({ dashboard: data });
  },

  createVaultItem: async (payload) => {
    const data = await getApi()?.data?.createVaultItem(payload);
    if (data) set({ dashboard: data, quickModal: null });
  },
  importVaultPaths: async (paths) => {
    const result = await getApi()?.data?.importVaultPaths?.(paths);
    if (result?.dashboard) set({ dashboard: result.dashboard });
    return result;
  },
  deleteVaultItem: async (id) => {
    const data = await getApi()?.data?.deleteVaultItem(id);
    if (data) set({ dashboard: data });
  },
  deleteVaultFolder: async (folderName) => {
    const data = await getApi()?.data?.deleteVaultFolder?.(folderName);
    if (data) set({ dashboard: data });
  },
  openVaultItem: async (id) => {
    const result = await getApi()?.system?.openVaultItem?.(id);
    if (result?.dashboard) set({ dashboard: result.dashboard });
    return result?.opened === true;
  },

  pickVaultFile: async () => getApi()?.system?.pickFile?.() || null,
  openVaultTarget: async (target) => getApi()?.system?.openVaultTarget?.(target) || false,
  notifyDesktop: async (title, body) => getApi()?.system?.notify?.(title, body) || false,
  logFocusSession: async (payload) => {
    const dailyWorkHistory = await getApi()?.data?.logFocusSession?.(payload);
    if (dailyWorkHistory) set({ dailyWorkHistory });
    return dailyWorkHistory;
  },
  loadDesktopSettings: async () => {
    const desktopSettings = await getApi()?.data?.getDesktopSettings?.();
    if (desktopSettings) set({ desktopSettings });
    return desktopSettings;
  },
  saveDesktopSettings: async (payload) => {
    const desktopSettings = await getApi()?.data?.saveDesktopSettings?.(payload);
    if (desktopSettings) set({ desktopSettings });
    return desktopSettings;
  },
  loadBackups: async () => {
    const backups = await getApi()?.data?.listBackups?.();
    if (backups) set({ backups });
    return backups || [];
  },
  restoreBackup: async (name) => {
    const dashboard = await getApi()?.data?.restoreBackup?.(name);
    if (dashboard) {
      const dailyWorkHistory = await getApi()?.data?.getTodayWorkHistory?.();
      set({ dashboard, dailyWorkHistory });
    }
    return dashboard;
  },

  backupDatabase: async () => {
    const res = await getApi()?.data?.backupDatabase();
    if (res) set({ lastBackup: res });
    return res || null;
  },
  exportJson: async () => getApi()?.data?.exportJson?.() || { canceled: true },
  importJson: async () => {
    const res = await getApi()?.data?.importJson?.();
    if (res && !res.canceled && res.dashboard) {
      set({ dashboard: res.dashboard });
    }
    return res || { canceled: true };
  },
}));
