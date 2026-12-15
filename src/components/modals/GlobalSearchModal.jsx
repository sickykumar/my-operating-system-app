import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  X,
  CheckSquare,
  Brain,
  FileText,
  Layers,
  BellRing,
  FolderLock,
  Plus,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore';
import { parseSmartCapture } from '../../utils/smartEngine';

const SLASH_COMMANDS = [
  { cmd: '/task', desc: 'Create a task (e.g. /task Fix bug !high)' },
  { cmd: '/memory', desc: 'Save to Personal Memory' },
  { cmd: '/note', desc: 'Create a quick note' },
  { cmd: '/remind', desc: 'Set a reminder (e.g. /remind Call Alex 5pm)' },
  { cmd: '/focus', desc: 'Open Smart Focus & Daily Briefing' },
  { cmd: '/theme', desc: 'Open Theme Customizer in Settings' },
];

const SCOPE_TABS = [
  { id: 'all', label: 'All' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'memories', label: 'Memories' },
  { id: 'notes', label: 'Notes' },
  { id: 'projects', label: 'Projects' },
  { id: 'reminders', label: 'Reminders' },
  { id: 'vault', label: 'Vault' },
];

function HighlightMatch({ text, query }) {
  const clean = String(query || '').trim();
  if (!clean || !text) return <>{text}</>;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  return (
    <>
      {String(text)
        .split(regex)
        .map((part, i) =>
          regex.test(part) ? (
            <mark key={i} className="bg-blue-500/40 text-white rounded-sm px-0.5">
              {part}
            </mark>
          ) : (
            <React.Fragment key={i}>{part}</React.Fragment>
          )
        )}
    </>
  );
}

export function GlobalSearchModal() {
  const searchOpen = useAppStore((s) => s.searchOpen);
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);
  const setActiveNav = useAppStore((s) => s.setActiveNav);
  const setFocusOpen = useAppStore((s) => s.setFocusOpen);
  const openQuickModal = useAppStore((s) => s.openQuickModal);
  const createTask = useAppStore((s) => s.createTask);
  const createMemory = useAppStore((s) => s.createMemory);
  const createNote = useAppStore((s) => s.createNote);
  const createReminder = useAppStore((s) => s.createReminder);
  const dashboard = useAppStore((s) => s.dashboard);

  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('all');
  const [results, setResults] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(!searchOpen);
      }
      if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, setSearchOpen]);

  useEffect(() => {
    if (!searchOpen) {
      setQuery('');
      setResults(null);
      setScope('all');
      setActiveIndex(0);
      return;
    }
    const q = query.trim();
    if (!q) {
      setResults(null);
      setActiveIndex(0);
      return;
    }

    const api = window.osApi?.data;
    if (api?.searchAll) {
      api.searchAll(q).then((res) => {
        setResults(res);
        setActiveIndex(0);
      }).catch(() => {});
    }
  }, [query, searchOpen]);

  const flatItems = useMemo(() => {
    if (!results) return [];
    const list = [];
    const pushGroup = (items, type, nav, icon, color, getTitle, getSub) => {
      if (scope !== 'all' && scope !== type) return;
      for (const item of items || []) {
        list.push({
          key: `${type}-${item.id}`,
          type,
          nav,
          icon,
          color,
          title: getTitle(item),
          sub: getSub(item),
        });
      }
    };

    pushGroup(results.tasks, 'tasks', 'tasks', CheckSquare, 'text-blue-400', (t) => t.title, (t) => t.due_label);
    pushGroup(results.memories, 'memories', 'memory', Brain, 'text-teal-400', (m) => m.title, (m) => m.category);
    pushGroup(results.notes, 'notes', 'memory', FileText, 'text-pink-400', (n) => n.title, (n) => n.category);
    pushGroup(results.projects, 'projects', 'projects', Layers, 'text-violet-400', (p) => p.name, (p) => `${p.progress}%`);
    pushGroup(results.reminders, 'reminders', 'reminders', BellRing, 'text-amber-400', (r) => r.title, (r) => r.remind_at);
    pushGroup(results.vaultItems, 'vault', 'vault', FolderLock, 'text-cyan-400', (v) => v.title, (v) => v.category);
    return list;
  }, [results, scope]);

  if (!searchOpen) return null;

  const jumpTo = (nav) => {
    setActiveNav(nav);
    setSearchOpen(false);
  };

  const executeSlashCommand = async (raw) => {
    const trimmed = raw.trim();
    const [cmd, ...rest] = trimmed.split(/\s+/);
    const arg = rest.join(' ').trim();
    const lowerCmd = cmd.toLowerCase();

    if (lowerCmd === '/focus') {
      setSearchOpen(false);
      setFocusOpen(true);
      return true;
    }
    if (lowerCmd === '/theme') {
      setSearchOpen(false);
      setActiveNav('settings');
      return true;
    }
    if (lowerCmd === '/task' && arg) {
      const parsed = parseSmartCapture(arg);
      await createTask({
        title: parsed.cleanText,
        dueLabel: parsed.dueLabel,
        priority: parsed.priority,
        category: parsed.tags[0] || 'Work',
      });
      setSearchOpen(false);
      return true;
    }
    if (lowerCmd === '/memory' && arg) {
      const parsed = parseSmartCapture(arg);
      await createMemory({
        title: parsed.cleanText.slice(0, 48),
        content: parsed.cleanText,
        tags: parsed.tags.join(', '),
      });
      setSearchOpen(false);
      return true;
    }
    if (lowerCmd === '/note' && arg) {
      const parsed = parseSmartCapture(arg);
      await createNote({
        title: parsed.cleanText.slice(0, 48),
        content: parsed.cleanText,
        tags: parsed.tags.join(', '),
      });
      setSearchOpen(false);
      return true;
    }
    if (lowerCmd === '/remind' && arg) {
      const parsed = parseSmartCapture(arg);
      await createReminder({ title: parsed.cleanText, remindAt: parsed.remindAt });
      setSearchOpen(false);
      return true;
    }
    return false;
  };

  const handleInputKeyDown = async (e) => {
    if (e.key === 'Enter' && query.trim().startsWith('/')) {
      e.preventDefault();
      await executeSlashCommand(query);
      return;
    }
    if (flatItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Enter' && flatItems[activeIndex]) {
      e.preventDefault();
      jumpTo(flatItems[activeIndex].nav);
    }
  };

  const quickActions = [
    { label: 'New Task', type: 'task', color: 'text-blue-300' },
    { label: 'Save Memory', type: 'memory', color: 'text-teal-300' },
    { label: 'New Note', type: 'note', color: 'text-pink-300' },
    { label: 'New Project', type: 'project', color: 'text-violet-300' },
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-16 px-3">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setSearchOpen(false)}
          className="fixed inset-0 bg-black/70 backdrop-blur-md"
        />
        <motion.div
          initial={{ opacity: 0, y: -12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 340, damping: 26 }}
          className="relative z-10 w-full max-w-2xl rounded-3xl overflow-hidden border-0"
          style={{
            background: 'linear-gradient(145deg, #0c1a3d 0%, #111638 55%, #1d1445 100%)',
            filter: 'saturate(1.16) brightness(1.06)',
            boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.26), 0 28px 60px -16px rgba(59,130,246,0.48)',
          }}
        >
          {/* Search Input Header */}
          <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
            <Search className="w-4 h-4 text-blue-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search tasks, memories, notes, projects, reminders, vault..."
              className="flex-1 bg-transparent text-sm sm:text-[15px] text-white placeholder-slate-400 focus:outline-hidden min-w-0"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="px-2 py-1 rounded-lg bg-white/10 text-[11px] text-slate-300 hover:text-white cursor-pointer"
            >
              Esc
            </button>
          </div>

          {/* Scope Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 px-4 py-2.5 border-b border-white/[0.06] bg-white/[0.02]">
            {SCOPE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setScope(tab.id);
                  setActiveIndex(0);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-all ${
                  scope === tab.id
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                    : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Results / Slash Commands / Empty Quick Actions */}
          <div className="max-h-[58vh] overflow-y-auto p-3.5 space-y-3">
            {query.trim().startsWith('/') ? (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-300 px-2">
                  Smart Slash Commands (press Enter to run)
                </div>
                {SLASH_COMMANDS.filter((c) =>
                  c.cmd.startsWith(query.trim().split(/\s+/)[0].toLowerCase())
                ).map((c) => (
                  <button
                    key={c.cmd}
                    type="button"
                    onClick={() => {
                      if (c.cmd === '/focus' || c.cmd === '/theme') {
                        executeSlashCommand(c.cmd);
                      } else {
                        setQuery(`${c.cmd} `);
                      }
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-blue-600/25 text-left cursor-pointer"
                  >
                    <span className="font-mono text-xs font-semibold text-blue-300">{c.cmd}</span>
                    <span className="text-xs text-slate-300 truncate">{c.desc}</span>
                  </button>
                ))}
              </div>
            ) : !query.trim() ? (
              <div className="space-y-4 p-1">
                {dashboard.recentSearches?.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      <span>Recent Searches</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {dashboard.recentSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => setQuery(term)}
                          className="px-3 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-xs text-slate-200 cursor-pointer"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Quick Capture Actions
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {quickActions.map((act) => (
                      <button
                        key={act.type}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          openQuickModal(act.type);
                        }}
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white cursor-pointer transition-colors"
                      >
                        <Plus className={`w-3.5 h-3.5 ${act.color}`} />
                        <span>{act.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : flatItems.length === 0 ? (
              <div className="py-8 text-center text-xs sm:text-sm text-slate-300/80">
                No matching items found for &ldquo;{query}&rdquo;.
              </div>
            ) : (
              <div className="space-y-1">
                {flatItems.map((item, idx) => {
                  const Icon = item.icon;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => jumpTo(item.nav)}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left cursor-pointer transition-all ${
                        isActive ? 'bg-blue-600/30 ring-1 ring-blue-400/50' : 'hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${item.color}`} />
                        <span className="text-xs sm:text-sm font-medium text-white truncate">
                          <HighlightMatch text={item.title} query={query} />
                        </span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-white/[0.07] text-slate-300 capitalize">
                          {item.sub || item.type}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Hints */}
          <div className="hidden sm:flex items-center justify-between px-5 py-2.5 border-t border-white/[0.06] bg-white/[0.02] text-[11px] text-slate-400">
            <span>&uarr;&darr; Navigate &middot; Enter to open</span>
            <span>Ctrl + K to toggle</span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
