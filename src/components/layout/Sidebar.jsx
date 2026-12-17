import React from 'react';
import {
  Home,
  CheckSquare,
  Layers,
  Brain,
  BellRing,
  FolderLock,
  Activity,
  Cpu,
  Zap,
  BarChart3,
  AppWindow,
  Code2,
  Bot,
  CopyCheck,
  Monitor,
  Settings,
  X,
  ChevronDown,
  Briefcase,
  Terminal,
  Sparkles,
  ServerCog,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { BrandLogo3D } from '../visuals/BrandLogo3D';
import { useAppStore } from '../../store/useAppStore';

export const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'projects', label: 'Projects', icon: Layers },
  { id: 'memory', label: 'Memory', icon: Brain },
  { id: 'reminders', label: 'Reminders', icon: BellRing },
  { id: 'vault', label: 'Vault', icon: FolderLock },
  { id: 'code-editor', label: 'Code & AI', icon: Code2 },
  { id: 'file-tools', label: 'File Tools', icon: CopyCheck },
  { id: 'screen-time', label: 'Screen Time', icon: Monitor },
  { id: 'workspaces', label: 'Workspaces', icon: Layers },
  { id: 'automations', label: 'Automations', icon: Zap },
  { id: 'insights', label: 'Weekly Insights', icon: BarChart3 },
  { id: 'app-launcher', label: 'App Launcher', icon: AppWindow },
  { id: 'system-monitor', label: 'System Monitor', icon: Activity },
  { id: 'bios', label: 'BIOS & Firmware', icon: Cpu },
];

const NEW_FEATURE_IDS = new Set(['vault', 'code-editor', 'file-tools', 'screen-time']);
const NEW_STICKER_ACTIVE = Date.now() < Date.parse('2027-01-01T00:00:00Z');

const NAV_GROUPS = [
  {
    id: 'productivity',
    label: 'Productivity',
    icon: Briefcase,
    items: [
      { id: 'tasks', label: 'Tasks', icon: CheckSquare },
      { id: 'projects', label: 'Projects', icon: Layers },
      { id: 'memory', label: 'Memory', icon: Brain },
      { id: 'reminders', label: 'Reminders', icon: BellRing },
    ],
  },
  {
    id: 'developer',
    label: 'Vault & Dev',
    icon: Terminal,
    items: [
      { id: 'vault', label: 'Vault', icon: FolderLock },
      { id: 'code-editor', label: 'Code & AI', icon: Code2 },
      { id: 'file-tools', label: 'File Tools', icon: CopyCheck },
    ],
  },
  {
    id: 'insights',
    label: 'Flow & Insights',
    icon: Sparkles,
    items: [
      { id: 'workspaces', label: 'Workspaces', icon: Layers },
      { id: 'automations', label: 'Automations', icon: Zap },
      { id: 'insights', label: 'Weekly Insights', icon: BarChart3 },
      { id: 'screen-time', label: 'Screen Time', icon: Monitor },
    ],
  },
  {
    id: 'system',
    label: 'System & OS',
    icon: ServerCog,
    items: [
      { id: 'app-launcher', label: 'App Launcher', icon: AppWindow },
      { id: 'system-monitor', label: 'System Monitor', icon: Activity },
      { id: 'bios', label: 'BIOS & Firmware', icon: Cpu },
    ],
  },
];

const MOBILE_BOTTOM_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'memory', label: 'Memory', icon: Brain },
  { id: 'projects', label: 'Projects', icon: Layers },
  { id: 'vault', label: 'Vault', icon: FolderLock },
  { id: 'system-monitor', label: 'Monitor', icon: Activity },
];

function SidebarContent({ onClose, onOpenWhatsNew }) {
  const activeNav = useAppStore((s) => s.activeNav);
  const setActiveNav = useAppStore((s) => s.setActiveNav);
  const counts = useAppStore((s) => s.dashboard.counts);
  const [openGroups, setOpenGroups] = React.useState({
    productivity: true,
    developer: false,
    insights: false,
    system: false,
  });

  React.useEffect(() => {
    const ownerGroup = NAV_GROUPS.find((g) => g.items.some((item) => item.id === activeNav));
    if (ownerGroup) {
      setOpenGroups((prev) => (prev[ownerGroup.id] ? prev : { ...prev, [ownerGroup.id]: true }));
    }
  }, [activeNav]);

  const toggleGroup = (groupId) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const getBadge = (id) => {
    if (id === 'tasks' && counts.pendingTasks > 0) return counts.pendingTasks;
    if (id === 'reminders' && counts.reminders > 0) return counts.reminders;
    return null;
  };

  const renderNavButton = (item, nested = false) => {
    const Icon = item.icon;
    const isActive = activeNav === item.id;
    const badge = getBadge(item.id);
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => setActiveNav(item.id)}
        className={`group relative w-full flex items-center justify-between ${
          nested ? 'px-3 py-2 text-[13px]' : 'px-3.5 py-2.5 text-[13.5px]'
        } rounded-xl font-medium transition-all duration-200 cursor-pointer ${
          isActive
            ? 'sidebar-active-pill text-white'
            : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.045] border border-transparent'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`w-[16px] h-[16px] shrink-0 transition-colors ${
              isActive ? 'text-blue-300 drop-shadow-[0_0_8px_rgba(96,165,250,0.65)]' : 'text-slate-400 group-hover:text-slate-200'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {badge !== null ? (
          <span
            className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-md shrink-0 ${
              isActive
                ? 'bg-blue-400/25 text-blue-100 border border-blue-300/30'
                : 'bg-white/8 text-slate-300'
            }`}
          >
            {badge}
          </span>
        ) : NEW_STICKER_ACTIVE && NEW_FEATURE_IDS.has(item.id) ? (
          <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-full bg-gradient-to-r from-emerald-500/30 to-cyan-500/30 text-emerald-200 border border-emerald-400/35 shrink-0">
            New
          </span>
        ) : null}
      </button>
    );
  };

  return (
    <div className="relative flex flex-col h-full w-full overflow-hidden select-none">
      {/* Luminous neon wave silhouette at bottom of sidebar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-52 overflow-hidden opacity-80" aria-hidden="true">
        <div className="absolute -bottom-8 -left-10 w-56 h-48 rounded-full bg-blue-500/25 blur-[50px]" />
        <svg viewBox="0 0 240 160" fill="none" className="absolute bottom-0 w-full h-auto">
          <path
            d="M-10 135C45 105 95 75 155 88C195 96 225 78 250 56"
            stroke="url(#sidebarWave)"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="sidebarWave" x1="0" y1="130" x2="240" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#818CF8" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#EC4899" stopOpacity="0.35" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Brand Header */}
      <div className="app-drag relative z-10 flex items-center justify-between px-5 pt-6 pb-7">
        <div className="flex items-center gap-3">
          <BrandLogo3D size={36} />
          <div className="leading-tight">
            <div className="font-display text-[13px] font-bold tracking-[0.12em] text-white">
              OPERATING
            </div>
            <div className="font-display text-[11px] font-medium tracking-[0.18em] text-blue-300/80">
              SYSTEM
            </div>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="app-no-drag lg:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Primary Navigation */}
      <nav className="relative z-10 flex-1 px-3 space-y-2 overflow-y-auto" aria-label="Main navigation">
        {renderNavButton({ id: 'home', label: 'Home', icon: Home })}

        {NAV_GROUPS.map((group) => {
          const GroupIcon = group.icon;
          const isOpen = Boolean(openGroups[group.id]);
          const hasActiveChild = group.items.some((item) => item.id === activeNav);
          const groupBadge = group.items.reduce((sum, item) => sum + (getBadge(item.id) || 0), 0);
          const groupHasNew = NEW_STICKER_ACTIVE && group.items.some((item) => NEW_FEATURE_IDS.has(item.id));

          return (
            <div key={group.id} className="space-y-1">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                  hasActiveChild
                    ? 'text-blue-200 bg-white/[0.04]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <GroupIcon className={`w-3.5 h-3.5 shrink-0 ${hasActiveChild ? 'text-blue-300' : 'text-slate-500'}`} />
                  <span className="truncate">{group.label}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {!isOpen && groupHasNew && (
                    <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-full bg-gradient-to-r from-emerald-500/35 to-cyan-500/35 text-emerald-200 border border-emerald-400/40 shadow-[0_0_10px_rgba(16,185,129,0.3)]">
                      New
                    </span>
                  )}
                  {!isOpen && groupBadge > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-md bg-blue-500/20 text-blue-200">
                      {groupBadge}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180 text-slate-300' : 'text-slate-500'}`}
                  />
                </span>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden pl-2 space-y-0.5 border-l border-white/[0.07] ml-3"
                  >
                    {group.items.map((item) => renderNavButton(item, true))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>

      {/* Bottom Settings & v2.0 What's New */}
      <div className="relative z-10 p-3 mt-auto border-t border-white/[0.06] space-y-1.5">
        {NEW_STICKER_ACTIVE && (
          <button
            type="button"
            onClick={() => onOpenWhatsNew?.()}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-emerald-500/20 via-cyan-500/20 to-blue-500/20 text-emerald-200 border border-emerald-400/35 hover:brightness-110 transition-all cursor-pointer shadow-[0_0_16px_rgba(16,185,129,0.2)]"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-300" />
              <span>What&apos;s New in v2.0</span>
            </span>
            <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase rounded-full bg-emerald-400/25 text-emerald-100">
              New
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveNav('settings')}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-200 cursor-pointer ${
            activeNav === 'settings'
              ? 'sidebar-active-pill text-white'
              : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.045] border border-transparent'
          }`}
        >
          <Settings className={`w-[17px] h-[17px] ${activeNav === 'settings' ? 'text-blue-300' : 'text-slate-400'}`} />
          <span>Settings</span>
        </button>
      </div>
    </div>
  );
}

export function Sidebar() {
  const mobileDrawerOpen = useAppStore((s) => s.mobileDrawerOpen);
  const setMobileDrawerOpen = useAppStore((s) => s.setMobileDrawerOpen);
  const activeNav = useAppStore((s) => s.activeNav);
  const setActiveNav = useAppStore((s) => s.setActiveNav);
  const [whatsNewOpen, setWhatsNewOpen] = React.useState(false);

  const openFeature = (navId) => {
    setWhatsNewOpen(false);
    setActiveNav(navId);
  };

  const WHATS_NEW_ITEMS = [
    {
      id: 'code-editor',
      title: 'Code & AI Workspace',
      desc: 'Auto file-name detection, auto-indent, 1-click Copy/Paste, and Multi-API AI Chat with automatic credit/quota failover.',
    },
    {
      id: 'vault',
      title: 'Windows Hello & 2FA Vault',
      desc: '3D hidden category buttons, Windows Hello per-section unlock, 2FA Master Passphrase for API keys, Photo Gallery, WhatsApp/Email Share, and D: Drive storage.',
    },
    {
      id: 'file-tools',
      title: 'Duplicate Finder & Bulk Renamer',
      desc: 'SHA-256 duplicate file cleanup (safe Recycle Bin) and 1-click batch photo/file renaming.',
    },
    {
      id: 'screen-time',
      title: 'Active App Screen-Time Tracker',
      desc: '100% local foreground app usage & productivity breakdown stored in SQLite.',
    },
    {
      id: 'settings',
      title: 'App Startup Lock & Auto-Updater',
      desc: 'Optional Windows Hello / PIN lock on startup + GitHub Releases auto-update support.',
    },
  ];

  return (
    <>
      {/* Desktop Glass Sidebar (1024px+) */}
      <aside
        className="hidden lg:flex lg:w-[216px] xl:w-[232px] shrink-0 h-full border-r border-white/[0.07] backdrop-blur-2xl transition-colors duration-300"
        style={{ background: 'var(--os-bg-sidebar)' }}
      >
        <SidebarContent onOpenWhatsNew={() => setWhatsNewOpen(true)} />
      </aside>

      {/* Mobile & Tablet Slide-over Drawer (<1024px) */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-[250px] max-w-[82vw] h-full border-r border-white/10 backdrop-blur-2xl shadow-2xl"
              style={{ backgroundColor: 'var(--os-bg-sidebar)' }}
            >
              <SidebarContent
                onClose={() => setMobileDrawerOpen(false)}
                onOpenWhatsNew={() => {
                  setMobileDrawerOpen(false);
                  setWhatsNewOpen(true);
                }}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Compact Bottom Navigation for Small Screens (350px - 767px) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/[0.09] backdrop-blur-2xl px-1.5 py-1.5 flex items-center justify-around"
        style={{ backgroundColor: 'var(--os-bg-sidebar)' }}
        aria-label="Mobile navigation"
      >
        {MOBILE_BOTTOM_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              className={`flex flex-col items-center justify-center min-w-[54px] py-1.5 px-2 rounded-xl transition-all cursor-pointer ${
                isActive
                  ? 'text-blue-300 bg-blue-500/15 border border-blue-400/25'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="text-[10px] font-medium mt-0.5 leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Highlighted What's New in v2.0 Modal */}
      {whatsNewOpen && (
        <div
          onClick={() => setWhatsNewOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card rounded-2xl p-5 sm:p-6 max-w-lg w-full space-y-4 border border-emerald-400/30 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-300" />
                <h2 className="font-display text-base sm:text-lg font-bold text-white">
                  What&apos;s New in v2.0.0
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWhatsNewOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {WHATS_NEW_ITEMS.map((feat) => (
                <div
                  key={feat.id}
                  className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase rounded-full bg-emerald-500/25 text-emerald-200 border border-emerald-400/35">
                        New
                      </span>
                      <h3 className="text-xs sm:text-sm font-semibold text-white">{feat.title}</h3>
                    </div>
                    <p className="text-[11px] text-slate-300/85 mt-1 leading-relaxed">{feat.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openFeature(feat.id)}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 text-[11px] font-semibold text-cyan-200 cursor-pointer"
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
