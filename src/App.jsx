import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar } from './components/layout/Sidebar';
import { TitleBar } from './components/layout/TitleBar';
import { DashboardView } from './components/dashboard/DashboardView';
import { TasksView } from './components/views/TasksView';
import { ProjectsView } from './components/views/ProjectsView';
import { MemoryView } from './components/views/MemoryView';
import { RemindersView } from './components/views/RemindersView';
import { VaultView } from './components/views/VaultView';
import { SystemMonitorView } from './components/views/SystemMonitorView';
import { BiosInfoView } from './components/views/BiosInfoView';
import { WorkspacesView } from './components/views/WorkspacesView';
import { AutomationsView } from './components/views/AutomationsView';
import { WeeklyInsightsView } from './components/views/WeeklyInsightsView';
import { AppLauncherView } from './components/views/AppLauncherView';
import { SettingsView } from './components/views/SettingsView';
import { QuickCreateModal } from './components/modals/QuickCreateModal';
import { GlobalSearchModal } from './components/modals/GlobalSearchModal';
import { CommandCenter } from './components/modals/CommandCenter';
import { ThemeProvider } from './components/theme-customizer';
import { AppLoadingScreen } from './components/feedback/AppLoadingScreen';
import { useAppStore } from './store/useAppStore';
import { useMusicStore } from './components/music-player';

export default function App() {
  const activeNav = useAppStore((s) => s.activeNav);
  const isLoading = useAppStore((s) => s.loading);
  const [minimumLoadingElapsed, setMinimumLoadingElapsed] = useState(false);
  const loadDashboard = useAppStore((s) => s.loadDashboard);
  const setActiveNav = useAppStore((s) => s.setActiveNav);
  const openQuickModal = useAppStore((s) => s.openQuickModal);
  const commandCenterOpen = useAppStore((s) => s.commandCenterOpen);
  const setCommandCenterOpen = useAppStore((s) => s.setCommandCenterOpen);
  const hydrateMusic = useMusicStore((s) => s.hydrateFromDb);

  useEffect(() => {
    loadDashboard();
    hydrateMusic();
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
      {isLoading || !minimumLoadingElapsed ? <AppLoadingScreen /> : (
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
                    {renderView()}
                  </motion.div>
                </AnimatePresence>
              </div>
            </main>
          </div>

          {/* Modals */}
          <QuickCreateModal />
          <GlobalSearchModal />
          <CommandCenter open={commandCenterOpen} onOpenChange={setCommandCenterOpen} />
        </div>
      )}
    </ThemeProvider>
  );
}
