import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Search,
  Bell,
  Settings,
  Menu,
  Minus,
  Square,
  Copy,
  X,
  Clock,
  Check,
  Plus,
  Command,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore';
import { BrandLogo3D } from '../visuals/BrandLogo3D';
import { SmartFocusPopover } from '../smart/SmartFocusPopover';

export function TitleBar() {
  const setMobileDrawerOpen = useAppStore((s) => s.setMobileDrawerOpen);
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);
  const commandCenterOpen = useAppStore((s) => s.commandCenterOpen);
  const setCommandCenterOpen = useAppStore((s) => s.setCommandCenterOpen);
  const openQuickModal = useAppStore((s) => s.openQuickModal);
  const notificationsOpen = useAppStore((s) => s.notificationsOpen);
  const setNotificationsOpen = useAppStore((s) => s.setNotificationsOpen);
  const focusOpen = useAppStore((s) => s.focusOpen);
  const setFocusOpen = useAppStore((s) => s.setFocusOpen);
  const setActiveNav = useAppStore((s) => s.setActiveNav);
  const reminders = useAppStore((s) => s.dashboard.reminders);
  const toggleReminder = useAppStore((s) => s.toggleReminder);

  const notifContainerRef = useRef(null);

  const [isMaximized, setIsMaximized] = useState(false);
  const [notificationHistory, setNotificationHistory] = useState([]);
  const [notificationError, setNotificationError] = useState('');
  const hasElectron = typeof window !== 'undefined' && Boolean(window.osApi?.window);

  const loadNotifications = useCallback(async () => {
    try {
      const entries = await window.osApi?.data?.getRecentNotifications?.(30);
      setNotificationHistory(entries || []);
      setNotificationError('');
    } catch (error) {
      setNotificationError(error.message || 'Unable to load notification history.');
    }
  }, []);

  useEffect(() => {
    if (!hasElectron) return;
    window.osApi.window.isMaximized().then(setIsMaximized).catch(() => {});
    const unsub = window.osApi.window.onMaximizeChange(setIsMaximized);
    const unsubscribeNotifications = window.osApi.window.onNotificationsUpdated(loadNotifications);
    loadNotifications();
    return () => {
      unsub?.();
      unsubscribeNotifications?.();
    };
  }, [hasElectron, loadNotifications]);

  useEffect(() => {
    if (notificationsOpen) loadNotifications();
  }, [notificationsOpen, loadNotifications]);

  useEffect(() => {
    if (!notificationsOpen) return undefined;
    const handleOutside = (event) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === 'Escape') setNotificationsOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [notificationsOpen, setNotificationsOpen]);

  const markNotificationRead = async (id) => {
    try {
      await window.osApi.data.markNotificationRead(id);
      await loadNotifications();
    } catch (error) {
      setNotificationError(error.message || 'Unable to update notification.');
    }
  };

  return (
    <header
      className={`app-drag relative ${notificationsOpen || focusOpen ? 'z-999' : 'z-30'} flex items-center justify-between gap-1.5 sm:gap-4 px-2.5 sm:px-6 py-3 sm:py-3.5 border-b border-white/6 backdrop-blur-xl shrink-0 transition-colors duration-300`}
      style={{ background: 'var(--os-bg-topbar)' }}
    >
      {/* Left: Mobile menu + compact brand on <1024px */}
      <div className="app-no-drag flex items-center gap-1.5 sm:gap-2 lg:hidden shrink-0">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="p-1.5 sm:p-2 rounded-xl glass-pill text-slate-300 hover:text-white cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="hidden sm:flex items-center gap-2">
          <BrandLogo3D size={26} />
        </div>
      </div>

      {/* Center/Left: Global Search Trigger (Full available width) */}
      <div className="app-no-drag flex-1 min-w-0">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="w-full flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-5 py-2 sm:py-3 rounded-full glass-pill text-left text-xs sm:text-sm text-slate-300 hover:text-white cursor-pointer border-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
        >
          <span className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-400 shrink-0" />
            <span className="truncate hidden sm:inline">Search tasks, memories, notes, projects, vault...</span>
            <span className="truncate sm:hidden">Search...</span>
          </span>
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-medium text-slate-300 bg-white/6 border border-white/10 rounded-md shrink-0">
            Ctrl + K
          </kbd>
        </button>
      </div>

      {/* Right: Focus, Quick Capture, Notifications, Settings, Electron Window Controls */}
      <div className="app-no-drag flex items-center gap-1 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => setCommandCenterOpen(!commandCenterOpen)}
          className="hidden sm:inline-flex p-2 rounded-xl glass-pill text-slate-300 hover:text-white cursor-pointer"
          aria-label="Open Command Center"
          title="Command Center (Ctrl+Shift+P)"
        >
          <Command className="w-4 h-4" />
        </button>
        <SmartFocusPopover />
        <button
          type="button"
          onClick={() => openQuickModal('memory')}
          className="hidden sm:inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-blue-600/85 hover:bg-blue-500 text-xs font-semibold text-white shadow-md shadow-blue-600/25 cursor-pointer"
          aria-label="Global Quick Capture"
          title="Quick Capture (Ctrl+Shift+N)"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Capture</span>
        </button>
        {/* Notifications Bell */}
        <div ref={notifContainerRef} className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !notificationsOpen;
              if (next) setFocusOpen(false);
              setNotificationsOpen(next);
            }}
            className="relative p-1.5 sm:p-2 rounded-xl glass-pill text-slate-300 hover:text-white cursor-pointer"
            aria-label="Notifications and upcoming reminders"
          >
            <Bell className="w-4 h-4" />
            {(reminders.length > 0 || notificationHistory.some((entry) => !entry.readAt)) && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-400 shadow-[0_0_8px_#60a5fa]" />
            )}
          </button>

          <AnimatePresence>
            {notificationsOpen && (
              <>
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.16 }}
                  className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-12 z-50 w-[min(320px,calc(100vw-24px))] rounded-2xl glass-panel p-3.5 shadow-2xl"
                  style={{
                    background: 'linear-gradient(145deg, color-mix(in srgb, var(--os-surface-glass) 10%, var(--os-bg-void)) 0%, color-mix(in srgb, var(--os-surface-glass-2) 10%, var(--os-bg-void)) 100%)',
                  }}
                >
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/8">
                    <span className="text-xs font-semibold tracking-wide uppercase text-slate-300">Notifications</span>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => window.osApi.data.markAllNotificationsRead().then(loadNotifications).catch((error) => setNotificationError(error.message))} className="text-[10px] text-blue-300 hover:text-white">Mark read</button>
                      <button type="button" onClick={() => window.osApi.data.clearNotifications().then(loadNotifications).catch((error) => setNotificationError(error.message))} className="rounded-sm p-1 text-slate-400 hover:text-rose-200" aria-label="Clear notification history"><Trash2 className="h-3 w-3" /></button>
                      <button type="button" onClick={() => { setNotificationsOpen(false); setActiveNav('reminders'); }} className="text-[10px] text-blue-400 hover:text-blue-300 cursor-pointer">Reminders</button>
                    </div>
                  </div>
                  {notificationError && <p role="alert" className="mb-2 text-[10px] text-rose-200">{notificationError}</p>}
                  <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">Recent alerts</p>
                  {notificationHistory.length === 0 ? (
                    <div className="py-3 text-center text-xs text-slate-400">No notifications yet.</div>
                  ) : (
                    <div className="max-h-44 space-y-1.5 overflow-y-auto">
                      {notificationHistory.slice(0, 6).map((entry) => (
                        <button key={entry.id} type="button" onClick={() => markNotificationRead(entry.id)} className={`w-full rounded-xl border p-2.5 text-left ${entry.readAt ? 'border-white/5 bg-white/2' : 'border-blue-300/15 bg-blue-500/[0.07]'}`}>
                          <span className="flex items-start justify-between gap-2">
                            <span className="min-w-0">
                              <span className="block truncate text-[11px] font-medium text-slate-100">{entry.title}</span>
                              <span className="mt-0.5 block wrap-break-word text-[10px] leading-relaxed text-slate-400">{entry.body}</span>
                            </span>
                            {!entry.readAt && <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300" />}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  <p className="mb-1.5 mt-3 border-t border-white/8 pt-2.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">Upcoming reminders</p>
                  {reminders.length === 0 ? (
                    <div className="py-2 text-center text-xs text-slate-400">No upcoming reminders scheduled.</div>
                  ) : (
                    <div className="max-h-32 space-y-2 overflow-y-auto">
                      {reminders.slice(0, 4).map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/3 border border-white/6"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-100 truncate">{r.title}</p>
                            <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3 text-blue-400" />
                              {r.remind_at}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleReminder(r.id)}
                            className="p-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/30 text-blue-300 transition-colors cursor-pointer"
                            title="Complete reminder"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

        {/* Settings Quick Icon */}
        <button
          type="button"
          onClick={() => setActiveNav('settings')}
          className="hidden sm:flex p-2 rounded-xl glass-pill text-slate-300 hover:text-white cursor-pointer"
          aria-label="Open Settings"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Electron Window Controls */}
        {hasElectron && (
          <div className="flex items-center gap-0.5 sm:gap-1 ml-0.5 sm:ml-1 pl-1 sm:pl-2 border-l border-white/[0.08]">
            <button
              type="button"
              onClick={() => window.osApi.window.minimize()}
              className="p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Minimize window"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => window.osApi.window.maximize()}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
            >
              {isMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => window.osApi.window.close()}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-rose-500/80 transition-colors cursor-pointer"
              aria-label="Close window"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
