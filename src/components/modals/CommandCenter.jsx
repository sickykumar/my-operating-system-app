import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Command, Search, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

const ACTIONS = [
  { title: 'Home', nav: 'home', words: 'dashboard' },
  { title: 'Tasks', nav: 'tasks', words: 'work' },
  { title: 'Reminders & Calendar', nav: 'reminders', words: 'schedule' },
  { title: 'Vault & API Keys', nav: 'vault', words: 'websites secrets credentials' },
  { title: 'Workspaces', nav: 'workspaces', words: 'presets' },
  { title: 'Automations', nav: 'automations', words: 'rules' },
  { title: 'Weekly Insights', nav: 'insights', words: 'analytics history' },
  { title: 'App Launcher', nav: 'app-launcher', words: 'windows programs' },
  { title: 'System Monitor', nav: 'system-monitor', words: 'storage cleanup' },
  { title: 'BIOS & Firmware', nav: 'bios', words: 'secure boot tpm' },
  { title: 'Settings', nav: 'settings', words: 'preferences notifications' },
  { title: 'Create a task', quick: 'task', words: 'new add' },
  { title: 'Create a reminder', quick: 'reminder', words: 'new add' },
  { title: 'Quick note', quick: 'note', words: 'capture memory' },
  { title: 'Start Focus', focus: true, words: 'pomodoro timer' },
];

export function CommandCenter({ open, onOpenChange }) {
  const setActiveNav = useAppStore((s) => s.setActiveNav);
  const openQuickModal = useAppStore((s) => s.openQuickModal);
  const setFocusOpen = useAppStore((s) => s.setFocusOpen);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'p') {
        event.preventDefault();
        onOpenChange(!open);
      } else if (event.key === 'Escape' && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    inputRef.current?.focus();
  }, [open]);

  const filteredActions = useMemo(() => {
    const term = query.trim().toLowerCase();
    return ACTIONS.filter((action) => !term || `${action.title} ${action.words}`.toLowerCase().includes(term));
  }, [query]);

  const runAction = (action) => {
    if (action.nav) setActiveNav(action.nav);
    else if (action.quick) openQuickModal(action.quick);
    else if (action.focus) setFocusOpen(true);
    onOpenChange(false);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % Math.max(filteredActions.length, 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + Math.max(filteredActions.length, 1)) % Math.max(filteredActions.length, 1));
    } else if (event.key === 'Enter' && filteredActions[activeIndex]) {
      event.preventDefault();
      runAction(filteredActions[activeIndex]);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/65 px-3 pt-[12vh] pb-8 backdrop-blur-xs">
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Close command center" onClick={() => onOpenChange(false)} />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Command Center"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--os-border-glow)] glass-panel shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--os-border-subtle)] px-4 py-3">
              <Command className="h-4 w-4 shrink-0 text-cyan-300" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Search actions, pages, and tools…"
                className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-slate-400 outline-hidden"
              />
              <kbd className="hidden shrink-0 rounded-sm border border-white/10 px-1.5 py-0.5 text-[10px] text-slate-400 sm:inline">Ctrl ⇧ P</kbd>
              <button type="button" onClick={() => onOpenChange(false)} className="rounded-lg p-1.5 text-slate-400 hover:text-white" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[55vh] overflow-y-auto p-2">
              {filteredActions.length ? filteredActions.map((action, index) => (
                <button
                  key={action.title}
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => runAction(action)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${
                    index === activeIndex ? 'bg-[var(--os-pill-active-bg)] text-white' : 'text-slate-300 hover:bg-white/[0.05]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Search className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span className="truncate">{action.title}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                </button>
              )) : (
                <p className="px-3 py-8 text-center text-xs text-slate-400">No matching actions.</p>
              )}
            </div>
          </motion.section>
        </div>
      )}
    </AnimatePresence>
  );
}
