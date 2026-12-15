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
  Settings,
  X,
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
  { id: 'workspaces', label: 'Workspaces', icon: Layers },
  { id: 'automations', label: 'Automations', icon: Zap },
  { id: 'insights', label: 'Weekly Insights', icon: BarChart3 },
  { id: 'app-launcher', label: 'App Launcher', icon: AppWindow },
  { id: 'system-monitor', label: 'System Monitor', icon: Activity },
  { id: 'bios', label: 'BIOS & Firmware', icon: Cpu },
];

const MOBILE_BOTTOM_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'memory', label: 'Memory', icon: Brain },
  { id: 'projects', label: 'Projects', icon: Layers },
  { id: 'vault', label: 'Vault', icon: FolderLock },
  { id: 'system-monitor', label: 'Monitor', icon: Activity },
];

function SidebarContent({ onClose }) {
  const activeNav = useAppStore((s) => s.activeNav);
  const setActiveNav = useAppStore((s) => s.setActiveNav);
  const counts = useAppStore((s) => s.dashboard.counts);

  const getBadge = (id) => {
    if (id === 'tasks' && counts.pendingTasks > 0) return counts.pendingTasks;
    if (id === 'reminders' && counts.reminders > 0) return counts.reminders;
    return null;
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
      <nav className="relative z-10 flex-1 px-3 space-y-1.5 overflow-y-auto" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          const badge = getBadge(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              className={`group relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'sidebar-active-pill text-white'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.045] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`w-[17px] h-[17px] transition-colors ${
                    isActive ? 'text-blue-300 drop-shadow-[0_0_8px_rgba(96,165,250,0.65)]' : 'text-slate-400 group-hover:text-slate-200'
                  }`}
                />
                <span>{item.label}</span>
              </span>
              {badge !== null && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-md ${
                    isActive
                      ? 'bg-blue-400/25 text-blue-100 border border-blue-300/30'
                      : 'bg-white/8 text-slate-300'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Settings */}
      <div className="relative z-10 p-3 mt-auto border-t border-white/[0.06]">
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

  return (
    <>
      {/* Desktop Glass Sidebar (1024px+) */}
      <aside
        className="hidden lg:flex lg:w-[216px] xl:w-[232px] shrink-0 h-full border-r border-white/[0.07] backdrop-blur-2xl transition-colors duration-300"
        style={{ background: 'var(--os-bg-sidebar)' }}
      >
        <SidebarContent />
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
              <SidebarContent onClose={() => setMobileDrawerOpen(false)} />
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
    </>
  );
}
