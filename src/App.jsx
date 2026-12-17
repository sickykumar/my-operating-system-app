import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar } from './components/layout/Sidebar';
import { TitleBar } from './components/layout/TitleBar';
import { DashboardView } from './components/dashboard/DashboardView';
import { ThemeProvider } from './components/theme-customizer';
import { AppLoadingScreen } from './components/feedback/AppLoadingScreen';
import { AppLockScreen } from './components/feedback/AppLockScreen';
import { useAppStore } from './store/useAppStore';
import { useMusicStore } from './components/music-player';

const lazyNamed = (loader, name) =>
  lazy(() => loader().then((mod) => ({ default: mod[name] })));

const TasksView = lazyNamed(() => import('./components/views/TasksView'), 'TasksView');
const ProjectsView = lazyNamed(() => import('./components/views/ProjectsView'), 'ProjectsView');
const MemoryView = lazyNamed(() => import('./components/views/MemoryView'), 'MemoryView');
const RemindersView = lazyNamed(() => import('./components/views/RemindersView'), 'RemindersView');
const VaultView = lazyNamed(() => import('./components/views/VaultView'), 'VaultView');
const WorkspacesView = lazyNamed(() => import('./components/views/WorkspacesView'), 'WorkspacesView');
const AutomationsView = lazyNamed(() => import('./components/views/AutomationsView'), 'AutomationsView');
const WeeklyInsightsView = lazyNamed(() => import('./components/views/WeeklyInsightsView'), 'WeeklyInsightsView');
const AppLauncherView = lazyNamed(() => import('./components/views/AppLauncherView'), 'AppLauncherView');
const CodeEditorView = lazyNamed(() => import('./components/views/CodeEditorView'), 'CodeEditorView');
const FileToolsView = lazyNamed(() => import('./components/views/FileToolsView'), 'FileToolsView');
const ScreenTimeView = lazyNamed(() => import('./components/views/ScreenTimeView'), 'ScreenTimeView');
const SystemMonitorView = lazyNamed(() => import('./components/views/SystemMonitorView'), 'SystemMonitorView');
const BiosInfoView = lazyNamed(() => import('./components/views/BiosInfoView'), 'BiosInfoView');
const SettingsView = lazyNamed(() => import('./components/views/SettingsView'), 'SettingsView');

const QuickCreateModal = lazyNamed(() => import('./components/modals/QuickCreateModal'), 'QuickCreateModal');
const GlobalSearchModal = lazyNamed(() => import('./components/modals/GlobalSearchModal'), 'GlobalSearchModal');
const CommandCenter = lazyNamed(() => import('./components/modals/CommandCenter'), 'CommandCenter');

function ViewFallback() {
  return (
    <div className="glass-card rounded-2xl p-8 flex items-center justify-center min-h-[240px] text-xs text-slate-400">
      Loading view...
    </div>
  );
}

export default function App() {
  const activeNav = useAppStore((s) => s.activeNav);
  const isLoading = useAppStore((s) => s.loading);
  const [minimumLoadingElapsed, setMinimumLoadingElapsed] = useState(false);
  const [appLockStatus, setAppLockStatus] = useState({ enabled: false, hasPin: false, windowsHelloAvailable: false });
  const [appUnlocked, setAppUnlocked] = useState(true);
  const loadDashboard = useAppStore((s) => s.loadDashboard);
  const setActiveNav = useAppStore((s) => s.setActiveNav);
  const openQuickModal = useAppStore((s) => s.openQuickModal);
  const commandCenterOpen = useAppStore((s) => s.commandCenterOpen);
  const setCommandCenterOpen = useAppStore((s) => s.setCommandCenterOpen);
  const hydrateMusic = useMusicStore((s) => s.hydrateFromDb);

  useEffect(() => {
    loadDashboard();
    hydrateMusic();
    window.osApi?.appLock?.getStatus?.().then((status) => {
      if (status) {
        setAppLockStatus(status);
        if (status.enabled) setAppUnlocked(false);
      }
    }).catch(() => {});
  }, [loadDashboard, hydrateMusic]);

  useEffect(() => {
    const timer = window.setTimeout(() => setMinimumLoadingElapsed(true), 500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const api = window.osApi?.window;
    const unsubscribeQuickCapture = api?.onQuickCapture?.(() => openQuickModal('task'));
    const unsubscribeReminders = api?.onNavigateReminders?.(() => setActiveNav('reminders'));
    const unsubscribeSystemMonitor = api?.onNavigateSystemMonitor?.(() => setActiveNav('system-monitor'));
    return () => {
      unsubscribeQuickCapture?.();
      unsubscribeReminders?.();
      unsubscribeSystemMonitor?.();
    };
  }, [openQuickModal, setActiveNav]);

  const renderView = () => {
    switch (activeNav) {
      case 'tasks':
        return <TasksView />;
      case 'projects':
        return <ProjectsView />;
      case 'memory':
        return <MemoryView />;
      case 'reminders':
        return <RemindersView />;
      case 'vault':
        return <VaultView />;
      case 'code-editor':
      case 'ai-assistant':
        return <CodeEditorView />;
      case 'file-tools':
        return <FileToolsView />;
      case 'screen-time':
        return <ScreenTimeView />;
      case 'workspaces':
        return <WorkspacesView />;
      case 'automations':
        return <AutomationsView />;
      case 'insights':
        return <WeeklyInsightsView />;
      case 'app-launcher':
        return <AppLauncherView />;
      case 'system-monitor':
        return <SystemMonitorView />;
      case 'bios':
        return <BiosInfoView />;
      case 'settings':
        return <SettingsView />;
      case 'home':
      default:
        return <DashboardView />;
    }
  };

  return (
    <ThemeProvider>
      {isLoading || !minimumLoadingElapsed ? <AppLoadingScreen /> : !appUnlocked ? (
        <AppLockScreen status={appLockStatus} onUnlocked={() => setAppUnlocked(true)} />
      ) : (
        <div
          className="relative flex h-screen w-screen overflow-hidden transition-all duration-500"
          style={{
            backgroundColor: 'var(--os-bg-void)',
            backgroundImage: 'var(--os-bg-gradient)',
            color: 'var(--os-text-primary)',
          }}
        >
          {/* Ambient Background Lighting */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
            <div
              className="absolute -top-36 right-[-8%] w-[540px] h-[540px] rounded-full blur-[130px] transition-colors duration-500"
              style={{ backgroundColor: 'var(--os-glow-1)' }}
            />
            <div
              className="absolute top-[28%] right-[12%] w-[420px] h-[420px] rounded-full blur-[120px] transition-colors duration-500"
              style={{ backgroundColor: 'var(--os-glow-2)' }}
            />
            <div
              className="absolute -bottom-40 left-[12%] w-[480px] h-[480px] rounded-full blur-[130px] transition-colors duration-500"
              style={{ backgroundColor: 'var(--os-glow-3)' }}
            />
          </div>

          {/* Left Sidebar (Desktop) + Drawer/Bottom Nav (Mobile) */}
          <Sidebar />

          {/* Main Content Shell */}
          <div className="relative z-10 flex-1 flex flex-col min-w-0 h-full overflow-hidden">
            <TitleBar />

            <main className="min-w-0 w-full flex-1 overflow-y-auto overflow-x-hidden px-3.5 py-4 sm:px-6 sm:py-5 lg:px-7 lg:py-4">
              <div className="min-w-0 max-w-[1380px] mx-auto w-full lg:h-full">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeNav}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="lg:h-full"
                  >
                    <Suspense fallback={<ViewFallback />}>
                      {renderView()}
                    </Suspense>
                  </motion.div>
                </AnimatePresence>
              </div>
            </main>
          </div>

          {/* Modals */}
          <Suspense fallback={null}>
            <QuickCreateModal />
            <GlobalSearchModal />
            <CommandCenter open={commandCenterOpen} onOpenChange={setCommandCenterOpen} />
          </Suspense>
        </div>
      )}
    </ThemeProvider>
  );
}
