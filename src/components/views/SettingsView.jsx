import React, { useEffect, useState } from 'react';
import { Database, Download, Upload, ShieldCheck, Bell, Palette, Sliders, Heart, Droplets, Timer, RefreshCw, ArrowDownToLine, RotateCcw, Lock } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { ThemeCustomizer } from '../theme-customizer';
import { MusicSettingsPanel } from '../music-player';

export function SettingsView() {
  const backupDatabase = useAppStore((s) => s.backupDatabase);
  const exportJson = useAppStore((s) => s.exportJson);
  const importJson = useAppStore((s) => s.importJson);
  const notifyDesktop = useAppStore((s) => s.notifyDesktop);
  const lastBackup = useAppStore((s) => s.lastBackup);
  const backups = useAppStore((s) => s.backups);
  const desktopSettings = useAppStore((s) => s.desktopSettings);
  const loadBackups = useAppStore((s) => s.loadBackups);
  const loadDesktopSettings = useAppStore((s) => s.loadDesktopSettings);
  const saveDesktopSettings = useAppStore((s) => s.saveDesktopSettings);
  const restoreBackup = useAppStore((s) => s.restoreBackup);

  const [activeTab, setActiveTab] = useState('general'); // 'general' | 'theme'
  const [statusMsg, setStatusMsg] = useState('');
  const [restoring, setRestoring] = useState('');
  const [wellnessSettings, setWellnessSettings] = useState({ enabled: true, audible: true, breakMinutes: 50, waterMinutes: 60 });
  const [breakMinutesDraft, setBreakMinutesDraft] = useState('50');
  const [waterMinutesDraft, setWaterMinutesDraft] = useState('60');
  const [wellnessStatus, setWellnessStatus] = useState('');
  const [updateInfo, setUpdateInfo] = useState({
    status: 'idle',
    currentVersion: '1.0.0',
    version: null,
    progress: 0,
    message: 'Ready to check for updates.',
    isPackaged: false,
  });
  const [appLock, setAppLock] = useState({ enabled: false, hasPin: false, windowsHelloAvailable: false });
  const [appLockPinInput, setAppLockPinInput] = useState('');
  const [appLockMsg, setAppLockMsg] = useState('');

  useEffect(() => {
    loadBackups().catch((error) => setStatusMsg(`Unable to load backups: ${error.message}`));
    loadDesktopSettings().catch((error) => setStatusMsg(`Unable to load desktop settings: ${error.message}`));
    window.osApi.data.getWellnessSettings()
      .then((settings) => {
        setWellnessSettings(settings);
        setBreakMinutesDraft(String(settings.breakMinutes));
        setWaterMinutesDraft(String(settings.waterMinutes));
      })
      .catch((error) => setWellnessStatus(`Unable to load wellness settings: ${error.message}`));

    window.osApi?.updater?.getInfo?.()
      .then((info) => {
        if (info) setUpdateInfo((prev) => ({ ...prev, ...info }));
      })
      .catch(() => {});

    const unsubUpdater = window.osApi?.updater?.onStatus?.((info) => {
      if (info) setUpdateInfo((prev) => ({ ...prev, ...info }));
    });
    window.osApi?.appLock?.getStatus?.().then((s) => {
      if (s) setAppLock(s);
    }).catch(() => {});
    return () => {
      if (typeof unsubUpdater === 'function') unsubUpdater();
    };
  }, [loadBackups, loadDesktopSettings]);

  const saveWellness = async (updates) => {
    setWellnessStatus('');
    try {
      const saved = await window.osApi.data.saveWellnessSettings(updates);
      setWellnessSettings(saved);
      setBreakMinutesDraft(String(saved.breakMinutes));
      setWaterMinutesDraft(String(saved.waterMinutes));
      setWellnessStatus('Reminder settings saved.');
    } catch (error) {
      setWellnessStatus(`Unable to save reminder settings: ${error.message}`);
    }
  };

  const saveReminderInterval = (key, value) => {
    const minutes = Number(value);
    if (!Number.isInteger(minutes) || minutes < 15 || minutes > 240) {
      setWellnessStatus('Choose an interval between 15 and 240 minutes.');
      return;
    }
    saveWellness({ [key]: minutes });
  };

  const handleTestSound = async () => {
    if (desktopSettings.notificationsPaused) {
      setWellnessStatus('Resume notifications before testing sound.');
      return;
    }
    try {
      const shown = await notifyDesktop('Sound check', 'Reminder sound is enabled when Windows allows notification audio.');
      setWellnessStatus(shown ? 'Test notification sent. Sound follows Windows notification settings.' : 'Windows desktop notifications are unavailable.');
    } catch (error) {
      setWellnessStatus(`Unable to send test notification: ${error.message}`);
    }
  };

  const handleCreateBackup = async () => {
    try {
      await backupDatabase();
      await loadBackups();
      setStatusMsg('Backup created successfully.');
    } catch (error) {
      setStatusMsg(`Backup failed: ${error.message}`);
    }
  };

  const handleRestore = async (backup) => {
    if (!window.confirm(`Restore the backup from ${new Date(backup.timestamp).toLocaleString()}? Current data will first be saved as a safety backup.`)) return;
    setRestoring(backup.name);
    setStatusMsg('');
    try {
      await restoreBackup(backup.name);
      await loadBackups();
      await loadDesktopSettings();
      setStatusMsg('Backup restored and application data reloaded.');
    } catch (error) {
      setStatusMsg(`Restore failed: ${error.message}`);
    } finally {
      setRestoring('');
    }
  };

  const formatFileSize = (size) => {
    if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleExport = async () => {
    const res = await exportJson();
    if (!res?.canceled) {
      setStatusMsg(`Exported JSON to ${res.filePath}`);
    }
  };

  const handleImport = async () => {
    try {
      const res = await importJson();
      if (!res?.canceled) {
        setStatusMsg('Backup imported and merged into local SQLite database.');
      }
    } catch (err) {
      setStatusMsg(`Import failed: ${err.message}`);
    }
  };

  return (
    <div className="pb-20 md:pb-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Settings &amp; Personalization
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Local-first SQLite backups, JSON export/import, and standalone Theme Customizer.
          </p>
        </div>

        {/* Settings Tabs */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer transition-all ${
              activeTab === 'general'
                ? 'sidebar-active-pill text-white'
                : 'glass-pill text-slate-300 hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>General &amp; Data</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('theme')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer transition-all ${
              activeTab === 'theme'
                ? 'sidebar-active-pill text-white'
                : 'glass-pill text-slate-300 hover:text-white'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Theme Customizer</span>
          </button>
        </div>
      </div>

      {activeTab === 'theme' ? (
        <ThemeCustomizer />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="glass-card rounded-2xl p-5 sm:p-6 min-h-[175px] space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-400/25 flex items-center justify-center text-blue-300">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-semibold text-white">SQLite Backup</h3>
                <p className="text-xs text-slate-400">Auto-backup runs daily + manual snapshots</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCreateBackup}
              className="px-4 py-2 rounded-xl glass-pill text-xs font-medium text-blue-200 hover:text-white cursor-pointer"
            >
              Create Manual Backup
            </button>
            {lastBackup?.path && (
              <p className="text-[11px] text-emerald-300 break-all">Saved: {lastBackup.path}</p>
            )}
            <div className="pt-2 border-t border-white/[0.08] space-y-2">
              <h4 className="text-xs font-medium text-slate-200">Recent local backups</h4>
              {backups.length === 0 ? (
                <p className="text-[11px] text-slate-400">No backups found yet.</p>
              ) : (
                <div className="space-y-2">
                  {backups.map((backup) => (
                    <div key={backup.name} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-200 break-all">{new Date(backup.timestamp).toLocaleString()}</p>
                        <p className="text-[10px] text-slate-400">
                          {formatFileSize(backup.size)} · {backup.name.startsWith('os-auto-')
                            ? 'Automatic'
                            : backup.name.startsWith('os-pre-restore-') ? 'Safety' : 'Manual'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(restoring)}
                        onClick={() => handleRestore(backup)}
                        className="self-start sm:self-auto px-3 py-1.5 rounded-lg glass-pill text-[11px] font-medium text-amber-200 hover:text-white disabled:opacity-50 cursor-pointer"
                      >
                        {restoring === backup.name ? 'Restoring…' : 'Restore'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 sm:p-6 min-h-[175px] space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-semibold text-white">Export &amp; Import</h3>
                <p className="text-xs text-slate-400">Portable productivity-data archive; encrypted API keys are excluded.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-pill text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={handleImport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-pill text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import JSON</span>
              </button>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 sm:p-6 min-h-[140px] space-y-3 md:col-span-2">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-400/25 flex items-center justify-center text-indigo-300">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-semibold text-white">Desktop Notifications</h3>
                  <p className="text-xs text-slate-400">
                    100% offline-capable local notifications via Electron
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  notifyDesktop('Operating System', 'Local desktop notifications are working.')
                }
                className="px-4 py-2 rounded-xl glass-pill text-xs font-medium text-indigo-200 hover:text-white cursor-pointer"
              >
                Send Test Notification
              </button>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-3 md:col-span-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-white">Desktop behavior</h3>
              <p className="text-xs text-slate-400 mt-1">Optional tray behavior and notification controls.</p>
            </div>
            <label className="flex items-start gap-3 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={desktopSettings.minimizeToTray}
                onChange={(event) => saveDesktopSettings({ minimizeToTray: event.target.checked }).catch((error) => setStatusMsg(`Unable to save setting: ${error.message}`))}
                className="mt-0.5 accent-blue-500"
              />
              <span>Minimize to system tray when closing the window</span>
            </label>
            <label className="flex items-start gap-3 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={desktopSettings.notificationsPaused}
                onChange={(event) => saveDesktopSettings({ notificationsPaused: event.target.checked }).catch((error) => setStatusMsg(`Unable to save setting: ${error.message}`))}
                className="mt-0.5 accent-blue-500"
              />
              <span>Pause reminder notifications</span>
            </label>
            {statusMsg && <p role="status" className="text-[11px] text-cyan-300 break-words">{statusMsg}</p>}
          </div>

          <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4 md:col-span-2">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-500/15 text-emerald-200">
                <Heart className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-sm font-semibold text-white">Break &amp; hydration reminders</h3>
                <p className="mt-1 text-xs text-slate-400">Native notifications repeat while the app is running. Sound follows Windows notification settings.</p>
              </div>
              <button type="button" onClick={handleTestSound} className="shrink-0 rounded-xl glass-pill px-3 py-2 text-[11px] text-emerald-100 hover:text-white">Test sound</button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-xs text-slate-200">
                <input type="checkbox" checked={wellnessSettings.enabled} onChange={(event) => saveWellness({ enabled: event.target.checked })} className="accent-emerald-500" />
                Enable wellness reminders
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-200">
                <input type="checkbox" checked={wellnessSettings.audible} onChange={(event) => saveWellness({ audible: event.target.checked })} className="accent-emerald-500" />
                Play notification sounds
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <Timer className="h-3.5 w-3.5 text-cyan-300" />
                Break every
                <input type="number" min="15" max="240" value={breakMinutesDraft} onChange={(event) => setBreakMinutesDraft(event.target.value)} onBlur={() => saveReminderInterval('breakMinutes', breakMinutesDraft)} className="w-20 rounded-lg border border-white/10 bg-[#0d1428] px-2 py-1.5 text-xs text-white" />
                min
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <Droplets className="h-3.5 w-3.5 text-blue-300" />
                Water every
                <input type="number" min="15" max="240" value={waterMinutesDraft} onChange={(event) => setWaterMinutesDraft(event.target.value)} onBlur={() => saveReminderInterval('waterMinutes', waterMinutesDraft)} className="w-20 rounded-lg border border-white/10 bg-[#0d1428] px-2 py-1.5 text-xs text-white" />
                min
              </label>
            </div>
            {wellnessStatus && <p role="status" className={`text-[11px] ${wellnessStatus.startsWith('Unable') || wellnessStatus.startsWith('Choose') ? 'text-rose-200' : 'text-emerald-200'}`}>{wellnessStatus}</p>}
          </div>

          <MusicSettingsPanel />

          {/* App Lock Security */}
          <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4 md:col-span-2">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-300">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-semibold text-white">App Startup Lock</h3>
                  <p className="text-xs text-slate-400">
                    Optional Windows Hello / Master PIN lock when opening Operating System
                  </p>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={appLock.enabled}
                  onChange={async (e) => {
                    const nextVal = e.target.checked;
                    if (nextVal && !appLock.windowsHelloAvailable && !appLock.hasPin) {
                      setAppLockMsg('Set an App Lock PIN below first before enabling startup lock.');
                      return;
                    }
                    const next = await window.osApi?.appLock?.setEnabled?.(nextVal);
                    if (next) setAppLock((prev) => ({ ...prev, ...next }));
                    setAppLockMsg(nextVal ? 'Startup App Lock enabled.' : 'Startup App Lock disabled.');
                  }}
                  className="accent-amber-500"
                />
                <span>Enable Lock</span>
              </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={appLockPinInput}
                onChange={(e) => setAppLockPinInput(e.target.value)}
                placeholder={appLock.hasPin ? 'Change App Lock PIN (4+ chars)...' : 'Set App Lock PIN (4+ chars)...'}
                className="flex-1 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  if (appLockPinInput.trim().length < 4) {
                    setAppLockMsg('PIN must be at least 4 characters.');
                    return;
                  }
                  const next = await window.osApi?.appLock?.setPin?.(appLockPinInput.trim());
                  if (next) setAppLock((prev) => ({ ...prev, ...next }));
                  setAppLockPinInput('');
                  setAppLockMsg('App Lock PIN saved securely.');
                }}
                className="px-4 py-2 rounded-xl glass-pill text-xs font-semibold text-amber-200 hover:text-white cursor-pointer"
              >
                {appLock.hasPin ? 'Update PIN' : 'Save PIN'}
              </button>
            </div>
            {appLockMsg && <p className="text-[11px] text-amber-200">{appLockMsg}</p>}
          </div>

          {/* App Updates & Release */}
          <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4 md:col-span-2">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center text-sky-300">
                  <RefreshCw className={`w-5 h-5 ${updateInfo.status === 'checking' ? 'animate-spin' : ''}`} />
                </div>
                <div>
                  <h3 className="font-display text-sm font-semibold text-white">App Updates &amp; Release</h3>
                  <p className="text-xs text-slate-400">
                    Version v{updateInfo.currentVersion || '1.0.0'} • Author: Sicky Kumar
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={updateInfo.status === 'checking' || updateInfo.status === 'downloading'}
                  onClick={() => window.osApi?.updater?.check?.()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-pill text-xs font-medium text-sky-200 hover:text-white disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${updateInfo.status === 'checking' ? 'animate-spin' : ''}`} />
                  <span>Check for Updates</span>
                </button>

                {updateInfo.status === 'available' && (
                  <button
                    type="button"
                    onClick={() => window.osApi?.updater?.download?.()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600/80 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    <ArrowDownToLine className="w-3.5 h-3.5" />
                    <span>Download v{updateInfo.version}</span>
                  </button>
                )}

                {updateInfo.status === 'downloaded' && (
                  <button
                    type="button"
                    onClick={() => window.osApi?.updater?.install?.()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restart &amp; Install</span>
                  </button>
                )}
              </div>
            </div>

            {updateInfo.status === 'downloading' && (
              <div className="space-y-1.5">
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500 transition-all duration-300"
                    style={{ width: `${updateInfo.progress || 0}%` }}
                  />
                </div>
                <p className="text-[11px] text-sky-300">{updateInfo.progress || 0}% downloaded</p>
              </div>
            )}

            <p role="status" className={`text-xs ${updateInfo.status === 'error' ? 'text-rose-300' : 'text-slate-300'}`}>
              {updateInfo.message}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
