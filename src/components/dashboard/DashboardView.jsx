import React, { useEffect, useRef, useState } from 'react';
import { Check, Plus, Zap, Calendar, Brain, CheckSquare, FileText, BellRing } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore';
import {
  Dashboard3DIcon,
  QuickCapture3DIllustration,
  TodaysWork3DIllustration,
} from '../visuals/Dashboard3DIcons';
import { HeroMusicPlayer3D } from '../music-player';

function getGreetingParts(hour) {
  if (hour < 12) return { first: 'Good', second: 'Morning!' };
  if (hour < 17) return { first: 'Good', second: 'Afternoon!' };
  return { first: 'Good', second: 'Evening!' };
}

function LiveClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let rafTimer = null;
    const scheduleNext = () => {
      const msToNextSecond = 1000 - (Date.now() % 1000);
      rafTimer = setTimeout(() => {
        setNow(new Date());
        scheduleNext();
      }, msToNextSecond + 5);
    };
    scheduleNext();
    return () => clearTimeout(rafTimer);
  }, []);

  const liveClock = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const liveDate = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <p
      className="text-xs sm:text-sm font-medium tracking-wide text-slate-200/90 mt-1.5 tabular-nums"
      style={{ color: 'var(--os-text-secondary)' }}
    >
      {liveDate} &middot; {liveClock}
    </p>
  );
}

function InteractiveProgressRing({ value, onChange }) {
  const svgRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const lastValRef = useRef(value);

  useEffect(() => {
    if (!dragging) {
      lastValRef.current = value;
    }
  }, [value, dragging]);

  const computePctFromEvent = (clientX, clientY, isDragMove = false) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return value;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    // Angle from top (12 o'clock) clockwise 0..360
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    let pct = Math.max(0, Math.min(100, Math.round((deg / 360) * 100)));

    if (isDragMove) {
      const prev = lastValRef.current;
      // Prevent wrap-around across 12 o'clock (100% -> 1% or 0% -> 99%)
      if (prev >= 50 && pct < prev - 50) {
        pct = 100;
      } else if (prev <= 50 && pct > prev + 50) {
        pct = 0;
      }
    }

    lastValRef.current = pct;
    return pct;
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => onChange(computePctFromEvent(e.clientX, e.clientY, true));
    const onUp = () => setDragging(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging]);

  const radius = 32;
  const circ = 2 * Math.PI * radius;
  const angleRad = ((value / 100) * 360 - 90) * (Math.PI / 180);
  const knobX = 40 + radius * Math.cos(angleRad);
  const knobY = 40 + radius * Math.sin(angleRad);

  return (
    <div
      className="relative w-22 h-22 shrink-0 flex items-center justify-center select-none cursor-grab active:cursor-grabbing"
      title="Drag or scroll with mouse to adjust Today's Progress"
      onPointerDown={(e) => {
        e.preventDefault();
        setDragging(true);
        onChange(computePctFromEvent(e.clientX, e.clientY, true));
      }}
      onWheel={(e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 5 : -5;
        onChange(Math.max(0, Math.min(100, value + delta)));
      }}
    >
      <svg ref={svgRef} viewBox="0 0 80 80" className="w-full h-full">
        <defs>
          <linearGradient id="progRingGrad" x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="55%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
        <circle cx="40" cy="40" r={radius} stroke="rgba(255,255,255,0.1)" strokeWidth="7" fill="none" />
        <circle
          cx="40"
          cy="40"
          r={radius}
          stroke="url(#progRingGrad)"
          strokeWidth="7"
          strokeLinecap="round"
          fill="none"
          transform="rotate(-90 40 40)"
          strokeDasharray={circ}
          strokeDashoffset={circ - (circ * value) / 100}
        />
        {/* Interactive Draggable Knob */}
        <circle
          cx={knobX}
          cy={knobY}
          r="5"
          fill="#ffffff"
          stroke="#38BDF8"
          strokeWidth="2.5"
          className="drop-shadow-[0_0_8px_rgba(56,189,248,0.9)]"
        />
      </svg>
      <div className="pointer-events-none absolute text-center">
        <div className="text-sm font-bold text-white leading-none tabular-nums">{value}%</div>
        <div className="text-[9px] text-slate-300 mt-0.5">Progress</div>
      </div>
    </div>
  );
}

export function DashboardView() {
  const dashboard = useAppStore((s) => s.dashboard);
  const todayProgress = useAppStore((s) => s.todayProgress);
  const setTodayProgress = useAppStore((s) => s.setTodayProgress);
  const openQuickModal = useAppStore((s) => s.openQuickModal);
  const setActiveNav = useAppStore((s) => s.setActiveNav);
  const toggleTask = useAppStore((s) => s.toggleTask);

  const { first, second } = getGreetingParts(new Date().getHours());

  const totalTasks = dashboard.tasks.length;
  const completedTasks = dashboard.tasks.filter((t) => t.completed).length;
  const autoProgressPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const progressPct = todayProgress !== null ? todayProgress : autoProgressPct;

  const handleToggleTodayTask = async (task) => {
    await toggleTask(task.id);
    const nextCompleted = task.completed ? completedTasks - 1 : completedTasks + 1;
    const nextPct = totalTasks > 0 ? Math.round((Math.max(0, nextCompleted) / totalTasks) * 100) : 0;
    await setTodayProgress(nextPct);
  };

  const statCards = [
    {
      id: 'tasks',
      nav: 'tasks',
      count: dashboard.counts.pendingTasks,
      label: "Today's Tasks",
      bg: 'linear-gradient(125deg, color-mix(in srgb, var(--os-accent-1) 26%, var(--os-bg-void)) 0%, color-mix(in srgb, var(--os-accent-1) 40%, var(--os-bg-void)) 52%, color-mix(in srgb, var(--os-accent-2) 40%, var(--os-bg-void)) 100%)',
      bar: 'var(--os-accent-1)',
      glow: 'var(--os-glow-1)',
    },
    {
      id: 'projects',
      nav: 'projects',
      count: dashboard.counts.activeProjects,
      label: 'Active Projects',
      bg: 'linear-gradient(125deg, color-mix(in srgb, var(--os-accent-2) 26%, var(--os-bg-void)) 0%, color-mix(in srgb, var(--os-accent-2) 40%, var(--os-bg-void)) 52%, color-mix(in srgb, var(--os-accent-1) 40%, var(--os-bg-void)) 100%)',
      bar: 'var(--os-accent-2)',
      glow: 'var(--os-glow-2)',
    },
    {
      id: 'memory',
      nav: 'memory',
      count: dashboard.counts.memories,
      label: 'Saved Memories',
      bg: 'linear-gradient(125deg, color-mix(in srgb, var(--os-accent-3) 26%, var(--os-bg-void)) 0%, color-mix(in srgb, var(--os-accent-3) 40%, var(--os-bg-void)) 52%, color-mix(in srgb, var(--os-accent-2) 40%, var(--os-bg-void)) 100%)',
      bar: 'var(--os-accent-3)',
      glow: 'var(--os-glow-3)',
    },
    {
      id: 'reminders',
      nav: 'reminders',
      count: dashboard.counts.reminders,
      label: 'Reminders',
      bg: 'linear-gradient(125deg, color-mix(in srgb, var(--os-accent-1) 26%, var(--os-bg-void)) 0%, color-mix(in srgb, var(--os-accent-1) 40%, var(--os-bg-void)) 52%, color-mix(in srgb, var(--os-accent-3) 40%, var(--os-bg-void)) 100%)',
      bar: 'var(--os-accent-1)',
      glow: 'var(--os-glow-1)',
    },
    {
      id: 'notes',
      nav: 'memory',
      count: dashboard.counts.notes || 0,
      label: 'Notes',
      bg: 'linear-gradient(125deg, color-mix(in srgb, var(--os-accent-2) 26%, var(--os-bg-void)) 0%, color-mix(in srgb, var(--os-accent-2) 40%, var(--os-bg-void)) 52%, color-mix(in srgb, var(--os-accent-3) 40%, var(--os-bg-void)) 100%)',
      bar: 'var(--os-accent-2)',
      glow: 'var(--os-glow-2)',
    },
    {
      id: 'vault',
      nav: 'vault',
      count: dashboard.counts.vault || 0,
      label: 'Vault Items',
      bg: 'linear-gradient(125deg, color-mix(in srgb, var(--os-accent-1) 26%, var(--os-bg-void)) 0%, color-mix(in srgb, var(--os-accent-1) 40%, var(--os-bg-void)) 52%, color-mix(in srgb, var(--os-accent-3) 40%, var(--os-bg-void)) 100%)',
      bar: 'var(--os-accent-1)',
      glow: 'var(--os-glow-1)',
    },
  ];

  const captureButtons = [
    { id: 'memory', label: 'Memory', icon: Brain, accent: '--os-accent-1' },
    { id: 'task', label: 'Task', icon: CheckSquare, accent: '--os-accent-2' },
    { id: 'note', label: 'Note', icon: FileText, accent: '--os-accent-3' },
    { id: 'reminder', label: 'Reminder', icon: BellRing, accent: '--os-accent-1' },
  ];

  return (
    <div className="space-y-4 sm:space-y-5 pb-20 md:pb-6 lg:pb-0 lg:space-y-0 lg:h-full lg:flex lg:flex-col lg:gap-4">
      {/* BORDERLESS HIGH-CONTRAST HERO WITH NEON WAVE */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="relative overflow-hidden rounded-2xl sm:rounded-3xl px-5 py-6 sm:px-8 sm:py-7 lg:flex-[0.85] lg:flex lg:items-center"
        style={{
          background: 'linear-gradient(105deg, var(--os-surface-glass) 0%, var(--os-surface-glass-2) 100%)',
          boxShadow: '0 22px 50px -18px var(--os-glow-1)',
        }}
      >
        {/* Flowing Neon Wave on Right */}
        <svg
          viewBox="0 0 600 160"
          fill="none"
          className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 h-full w-[65%] opacity-90"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="heroRibbon" x1="40" y1="120" x2="580" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0" />
              <stop offset="40%" stopColor="var(--os-accent-1)" stopOpacity="0.65" />
              <stop offset="75%" stopColor="var(--os-accent-3)" stopOpacity="0.85" />
              <stop offset="100%" stopColor="var(--os-accent-2)" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          <path d="M20 120C140 150 220 45 340 70C460 95 500 140 600 30" stroke="url(#heroRibbon)" strokeWidth="20" strokeLinecap="round" />
          <path d="M60 135C180 155 250 60 365 82C480 104 520 132 600 50" stroke="rgba(191,219,254,0.45)" strokeWidth="2.5" strokeLinecap="round" />
        </svg>

        <div className="relative z-10 w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight">
              <span className="text-white">{first} </span>
              <span
                className="bg-clip-text text-transparent"
                style={{
                  backgroundImage: 'linear-gradient(90deg, var(--os-accent-1), var(--os-accent-2), var(--os-accent-3))',
                }}
              >
                {second}
              </span>
            </h1>
            <LiveClock />
          </div>

          <HeroMusicPlayer3D />
        </div>
      </motion.section>

      {/* 6 BORDERLESS HIGH-SATURATION 3D BUTTON CARDS (PROPORTIONAL HEIGHT, ZERO SCROLL) */}
      <section aria-label="Workspace Overview" className="lg:flex-[1.35] lg:min-h-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 lg:grid-rows-2 lg:h-full gap-4">
          {statCards.map((card, index) => (
            <motion.button
              key={card.id}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: index * 0.04 }}
              whileHover={{ y: -4, scale: 1.02 }}
              whileTap={{ y: 1, scale: 0.98 }}
              onClick={() => setActiveNav(card.nav)}
              className="group relative overflow-hidden rounded-2xl px-5 py-5 sm:py-6 lg:py-4 min-h-27 lg:min-h-0 lg:h-full flex items-center justify-between gap-3 text-left cursor-pointer border-0"
              style={{
                background: card.bg,
                filter: 'saturate(1.16) brightness(1.06)',
                boxShadow: `inset 0 1px 0 rgba(255,255,255,0.28), 0 16px 32px -12px ${card.glow}`,
              }}
            >
              {/* Diagonal Light Beam Reflection */}
              <div
                className="pointer-events-none absolute inset-y-0 right-0 w-[52%] opacity-40 group-hover:opacity-65 transition-opacity"
                style={{
                  background: 'linear-gradient(135deg, transparent 26%, rgba(255,255,255,0.32) 100%)',
                }}
              />

              {/* Left: Glowing Vertical Bar + Count + Label */}
              <div className="relative z-10 flex items-center gap-4 min-w-0">
                <span
                  className="w-[4.5px] h-12 rounded-full shrink-0"
                  style={{
                    backgroundColor: card.bar,
                    boxShadow: `0 0 14px ${card.bar}`,
                  }}
                />
                <div className="min-w-0">
                  <div className="font-display text-3xl sm:text-[32px] font-bold text-white leading-none tabular-nums">
                    {card.count}
                  </div>
                  <div
                    className="text-xs sm:text-[13.5px] font-medium text-white/95 mt-1.5 truncate"
                    style={{ color: 'var(--os-text-primary)' }}
                  >
                    {card.label}
                  </div>
                </div>
              </div>

              {/* Right: Large 3D Glossy Icon */}
              <div className="relative z-10 shrink-0">
                <Dashboard3DIcon type={card.id} size={68} />
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* BOTTOM 2-COLUMN BORDERLESS GLOWING CARDS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 lg:flex-[1.25] lg:min-h-0">
        {/* QUICK CAPTURE CARD */}
        <section
          className="lg:col-span-6 relative overflow-hidden rounded-2xl p-5 sm:p-6 flex flex-col justify-between min-h-52.5 lg:min-h-0 lg:h-full border-0"
          style={{
            background: 'linear-gradient(155deg, var(--os-surface-glass) 0%, var(--os-surface-glass-2) 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18), 0 20px 40px -16px var(--os-glow-2)',
          }}
        >
          {/* Bottom Neon Glow Wave */}
          <div className="pointer-events-none absolute -bottom-10 inset-x-0 h-20 bg-linear-to-r from-blue-500/25 via-fuchsia-500/30 to-violet-500/25 blur-2xl" />

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Zap className="w-4 h-4" style={{ color: 'var(--os-accent-2)', fill: 'var(--os-accent-1)' }} />
                <span>Quick Capture</span>
              </h2>
              <p className="text-xs text-slate-300/85 mt-1" style={{ color: 'var(--os-text-secondary)' }}>
                Save anything instantly
              </p>
            </div>
            <QuickCapture3DIllustration />
          </div>

          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
            {captureButtons.map((btn) => {
              const Icon = btn.icon;
              return (
                <motion.button
                  key={btn.id}
                  type="button"
                  whileHover={{ y: -2, scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => openQuickModal(btn.id)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    background: `linear-gradient(135deg, color-mix(in srgb, var(${btn.accent}) 28%, var(--os-surface-glass)), color-mix(in srgb, var(${btn.accent}) 44%, var(--os-surface-glass-2)))`,
                    color: 'var(--os-text-primary)',
                    boxShadow: '0 6px 18px -4px var(--os-glow-1)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{btn.label}</span>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* TODAY'S WORK CARD */}
        <section
          className="lg:col-span-6 relative overflow-hidden rounded-2xl p-5 sm:p-6 flex flex-col justify-between min-h-52.5 lg:min-h-0 lg:h-full border-0"
          style={{
            background: 'linear-gradient(155deg, var(--os-surface-glass) 0%, var(--os-surface-glass-2) 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18), 0 20px 40px -16px var(--os-glow-1)',
          }}
        >
          <div className="pointer-events-none absolute -bottom-10 inset-x-0 h-20 bg-linear-to-r from-cyan-500/20 via-blue-500/30 to-violet-500/25 blur-2xl" />

          <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4" style={{ color: 'var(--os-accent-1)' }} />
              <span>Today&apos;s Work</span>
            </h2>
            <button
              type="button"
              onClick={() => openQuickModal('task')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-4">
            {/* Interactive Mouse-Draggable Circular Progress Ring */}
            <InteractiveProgressRing value={progressPct} onChange={setTodayProgress} />

            {/* Dynamic Task List or Clean Skeleton */}
            <div className="flex-1 min-w-0 space-y-2">
              {dashboard.tasks.length === 0 ? (
                [1, 2, 3].map((n) => (
                  <div key={n} className="flex items-center gap-2.5 opacity-60">
                    <span className="w-4 h-4 rounded-sm bg-white/10 shrink-0" />
                    <span className="h-2 rounded-full bg-white/15 flex-1" />
                  </div>
                ))
              ) : (
                dashboard.tasks.slice(0, 3).map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => handleToggleTodayTask(task)}
                    className="w-full flex items-center gap-2.5 text-left cursor-pointer group"
                  >
                    <span
                      className={`w-4 h-4 rounded-sm flex items-center justify-center shrink-0 ${
                        task.completed ? 'bg-blue-500 text-white' : 'bg-white/10 group-hover:bg-white/20'
                      }`}
                    >
                      {task.completed ? <Check className="w-3 h-3" /> : null}
                    </span>
                    <span className={`text-xs truncate ${task.completed ? 'line-through text-slate-400' : 'text-white'}`}>
                      {task.title}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="hidden sm:block shrink-0">
              <TodaysWork3DIllustration />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
