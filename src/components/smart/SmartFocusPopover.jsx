import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Timer, Play, Pause, RotateCcw, Sparkles, Check, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore';
import { getSmartDailyBriefing } from '../../utils/smartEngine';

export function SmartFocusPopover() {
  const focusOpen = useAppStore((s) => s.focusOpen);
  const setFocusOpen = useAppStore((s) => s.setFocusOpen);
  const setNotificationsOpen = useAppStore((s) => s.setNotificationsOpen);
  const focusPresetMinutes = useAppStore((s) => s.focusPresetMinutes);
  const tasks = useAppStore((s) => s.dashboard.tasks);
  const reminders = useAppStore((s) => s.dashboard.reminders);
  const toggleTask = useAppStore((s) => s.toggleTask);
  const notifyDesktop = useAppStore((s) => s.notifyDesktop);
  const logFocusSession = useAppStore((s) => s.logFocusSession);

  const [focusDuration, setFocusDuration] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [selectedTask, setSelectedTask] = useState('');
  const startedAt = useRef(null);
  const completionLogged = useRef(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!focusOpen) return undefined;
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setFocusOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === 'Escape') setFocusOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [focusOpen, setFocusOpen]);

  useEffect(() => {
    if (![25, 50].includes(focusPresetMinutes) || running) return;
    setFocusDuration(focusPresetMinutes);
    setSecondsLeft(focusPresetMinutes * 60);
  }, [focusPresetMinutes, running]);

  useEffect(() => {
    if (!running) return;
    if (secondsLeft === 0) {
      setRunning(false);
      if (!completionLogged.current) {
        completionLogged.current = true;
        notifyDesktop('Focus Session Complete', 'Great work! Take a short 5-minute break.');
        logFocusSession({
          taskId: selectedTask || null,
          durationMinutes: focusDuration,
          startedAt: startedAt.current,
        }).catch((error) => console.error('Failed to save focus session:', error));
      }
      return undefined;
    }
    const timer = setTimeout(() => setSecondsLeft((current) => Math.max(0, current - 1)), 1000);
    return () => clearTimeout(timer);
  }, [running, secondsLeft, focusDuration, selectedTask, notifyDesktop, logFocusSession]);

  const briefing = useMemo(
    () => getSmartDailyBriefing(tasks, reminders),
    [tasks, reminders]
  );

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !focusOpen;
          if (next) setNotificationsOpen(false);
          setFocusOpen(next);
        }}
        className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
          running
            ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
            : 'glass-pill text-slate-200 hover:text-white'
        }`}
        title="Smart Focus & Daily Briefing"
      >
        <Timer className="w-3.5 h-3.5 text-cyan-300" />
        <span className="tabular-nums">{running ? `${mins}:${secs}` : 'Focus'}</span>
      </button>

      <AnimatePresence>
        {focusOpen && (
          <>
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-12 z-50 w-[min(340px,calc(100vw-24px))] rounded-2xl p-4 shadow-2xl space-y-4 border-0"
              style={{
                background: 'linear-gradient(155deg, #0c1b40 0%, #13163c 60%, #1d1342 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22), 0 24px 50px -12px rgba(59,130,246,0.45)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Smart Focus &amp; Briefing</span>
                </span>
                <button
                  type="button"
                  onClick={() => setFocusOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Pomodoro Timer */}
              <div className="p-3.5 rounded-xl bg-white/[0.06] space-y-3">
                <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-display text-2xl font-bold text-white tabular-nums">
                    {mins}:{secs}
                  </div>
                  <div className="text-[11px] text-slate-300">Deep Work Session</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (running) {
                        setRunning(false);
                      } else {
                        if (secondsLeft === 0) setSecondsLeft(focusDuration * 60);
                        if (secondsLeft === 0 || !startedAt.current) {
                          startedAt.current = new Date().toISOString();
                          completionLogged.current = false;
                        }
                        setRunning(true);
                      }
                    }}
                    className="p-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
                    aria-label={running ? 'Pause timer' : 'Start timer'}
                  >
                    {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRunning(false);
                      setSecondsLeft(focusDuration * 60);
                      startedAt.current = null;
                      completionLogged.current = false;
                    }}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                    aria-label="Reset timer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[25, 50].map((minutes) => (
                    <button
                      key={minutes}
                      type="button"
                      disabled={running}
                      onClick={() => {
                        setFocusDuration(minutes);
                        setSecondsLeft(minutes * 60);
                        startedAt.current = null;
                        completionLogged.current = false;
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] cursor-pointer disabled:cursor-not-allowed ${
                        focusDuration === minutes ? 'sidebar-active-pill text-white' : 'glass-pill text-slate-300'
                      }`}
                    >
                      {minutes} min
                    </button>
                  ))}
                </div>
                <select
                  value={selectedTask}
                  onChange={(event) => setSelectedTask(event.target.value)}
                  disabled={running}
                  className="w-full min-w-0 px-2.5 py-2 rounded-lg bg-[var(--os-bg-select)] border border-white/10 text-xs text-white"
                  aria-label="Link focus session to a task"
                >
                  <option value="">No linked task</option>
                  {tasks.filter((task) => !task.completed).map((task) => (
                    <option key={task.id} value={task.id}>{task.title}</option>
                  ))}
                </select>
              </div>

              {/* Daily Briefing Summary */}
              <div className="space-y-2">
                <div className="text-xs text-slate-300">
                  <strong className="text-white">{briefing.pendingCount}</strong> pending tasks (
                  <strong className="text-rose-300">{briefing.highPriorityCount}</strong> high priority) &middot;{' '}
                  <strong className="text-amber-300">{briefing.upcomingRemindersCount}</strong> reminders
                </div>

                {briefing.topTasks.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Top Priorities
                    </div>
                    {briefing.topTasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleTask(t.id)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-left cursor-pointer"
                      >
                        <span className="w-3.5 h-3.5 rounded-sm border border-slate-400/70 flex items-center justify-center shrink-0">
                          {t.completed ? <Check className="w-2.5 h-2.5" /> : null}
                        </span>
                        <span className="text-xs text-white truncate">{t.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
