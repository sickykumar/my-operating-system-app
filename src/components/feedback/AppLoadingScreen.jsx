import React from 'react';
import { motion } from 'framer-motion';

export function AppLoadingScreen() {
  return (
    <main
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="relative grid min-h-screen place-items-center overflow-hidden px-4"
      style={{
        backgroundColor: 'var(--os-bg-void)',
        backgroundImage: 'var(--os-bg-gradient)',
        color: 'var(--os-text-primary)',
      }}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/4 h-80 w-80 rounded-full blur-[110px]"
        style={{ backgroundColor: 'var(--os-glow-1)' }}
        animate={{ opacity: [0.35, 0.7, 0.35], scale: [0.92, 1.08, 0.92] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 right-1/4 h-80 w-80 rounded-full blur-[110px]"
        style={{ backgroundColor: 'var(--os-glow-2)' }}
        animate={{ opacity: [0.55, 0.25, 0.55], scale: [1.05, 0.9, 1.05] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
      />

      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative z-10 flex w-full max-w-sm flex-col items-center rounded-3xl glass-card px-7 py-8 text-center"
      >
        <div className="relative mb-5 h-20 w-20">
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-white/10 border-t-[var(--os-accent-1)] border-r-[var(--os-accent-3)]"
            animate={{ rotate: 360 }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
            style={{ boxShadow: '0 0 24px -8px var(--os-glow-1)' }}
          />
          <motion.div
            aria-hidden="true"
            className="absolute inset-2 rounded-full border border-white/10 border-b-[var(--os-accent-2)]"
            animate={{ rotate: -360 }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'linear' }}
          />
          <div
            className="absolute inset-4 flex items-center justify-center rounded-full border border-white/10 font-display text-sm font-bold tracking-widest text-white"
            style={{
              background: 'linear-gradient(145deg, var(--os-surface-glass), var(--os-bg-deep))',
              boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.35), 0 0 18px -8px var(--os-glow-1)',
            }}
          >
            OS
          </div>
        </div>

        <p className="font-display text-sm font-semibold tracking-wide text-white">
          Preparing your workspace
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          Loading your local data and preferences
        </p>

        <div className="mt-5 flex items-center gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <motion.span
              key={dot}
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: 'var(--os-accent-1)' }}
              animate={{ opacity: [0.25, 1, 0.25], scale: [0.8, 1.2, 0.8] }}
              transition={{ duration: 0.9, repeat: Infinity, delay: dot * 0.18 }}
            />
          ))}
        </div>
      </motion.section>
    </main>
  );
}
