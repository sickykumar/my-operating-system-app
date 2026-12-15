import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Volume2,
  VolumeX,
  Plus,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useMusicStore } from './useMusicStore';

export function HeroMusicPlayer3D() {
  const tracks = useMusicStore((s) => s.tracks);
  const currentIndex = useMusicStore((s) => s.currentIndex);
  const isPlaying = useMusicStore((s) => s.isPlaying);
  const shuffle = useMusicStore((s) => s.shuffle);
  const volume = useMusicStore((s) => s.volume);

  const togglePlay = useMusicStore((s) => s.togglePlay);
  const next = useMusicStore((s) => s.next);
  const prev = useMusicStore((s) => s.prev);
  const toggleShuffle = useMusicStore((s) => s.toggleShuffle);
  const setVolume = useMusicStore((s) => s.setVolume);
  const pickLocalFiles = useMusicStore((s) => s.pickLocalFiles);

  const activeTrack = tracks[currentIndex] || null;

  return (
    <motion.div
      whileHover={{ y: -3, scale: 1.015, rotateX: 2, rotateY: -2 }}
      style={{
        perspective: 900,
        transformStyle: 'preserve-3d',
        background: 'linear-gradient(120deg, var(--os-accent-1) 0%, var(--os-accent-2) 50%, var(--os-accent-3) 100%)',
        boxShadow: '0 16px 36px -10px var(--os-glow-1)',
      }}
      className="relative z-10 p-[1.5px] rounded-2xl w-full min-w-0 sm:flex-1 sm:max-w-[560px]"
    >
      <div
        className="relative flex items-center gap-3 sm:gap-5 px-3 py-3.5 sm:px-7 sm:py-6 rounded-[15px] overflow-hidden w-full min-w-0 min-h-[112px] sm:min-h-[140px]"
        style={{
          background: 'linear-gradient(135deg, var(--os-surface-glass) 0%, var(--os-surface-glass-2) 100%)',
          filter: 'saturate(1.22) brightness(1.07)',
          boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.28), inset 0 -3px 0 rgba(0,0,0,0.4)',
        }}
      >
      {/* Continuous Specular 3D Light Sweep */}
      <motion.div
        animate={{ x: ['-130%', '220%'] }}
        transition={{ duration: 4.5, repeat: Infinity, repeatDelay: 1.5, ease: 'easeInOut' }}
        className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-linear-to-r from-transparent via-white/12 to-transparent"
      />

      {/* 3D Floating & Rotating Vinyl / Ambient Orb */}
      <div className="relative hidden min-[400px]:flex shrink-0 items-center justify-center" style={{ perspective: 500 }}>
        <motion.div
          animate={{ scale: [0.92, 1.15, 0.92], opacity: [0.45, 0.85, 0.45] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-0 rounded-full blur-md bg-cyan-400/50 pointer-events-none"
        />
        <motion.div
          animate={
            isPlaying
              ? { rotate: 360, y: [0, -3, 0], rotateY: [-10, 10, -10] }
              : { y: [0, -4, 0], rotateY: [-14, 14, -14], rotateX: [6, -6, 6] }
          }
          transition={
            isPlaying
              ? {
                  rotate: { duration: 4, repeat: Infinity, ease: 'linear' },
                  y: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
                  rotateY: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
                }
              : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }
          }
          className="relative w-11 h-11 sm:w-[70px] sm:h-[70px] rounded-full flex items-center justify-center"
          style={{
            transformStyle: 'preserve-3d',
            background:
              'radial-gradient(circle at 30% 30%, var(--os-accent-3) 0%, var(--os-accent-1) 38%, var(--os-accent-2) 72%, var(--os-bg-void) 100%)',
            boxShadow:
              'inset 0 2px 5px rgba(255,255,255,0.65), 0 10px 22px rgba(59,130,246,0.6)',
          }}
        >
          <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#0b1124] border border-white/70" />
        </motion.div>
      </div>

      {/* Track Info + Equalizer + Controls */}
      <div className="relative z-10 min-w-0 flex-1 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300/90">
                {isPlaying ? 'Now Playing · Local Audio' : 'Mind Relaxing Audio'}
              </span>
              {/* Live 3D Equalizer Bars */}
              <div className="flex items-end gap-0.5 h-3" aria-hidden="true">
                {[0, 1, 2, 3].map((bar) => (
                  <motion.span
                    key={bar}
                    animate={{
                      height: isPlaying ? ['30%', '100%', '45%', '90%', '30%'] : ['35%', '75%', '35%'],
                    }}
                    transition={{
                      duration: isPlaying ? 0.7 + bar * 0.15 : 1.6 + bar * 0.25,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="w-[3px] rounded-full"
                    style={{ background: 'linear-gradient(to top, var(--os-accent-1), var(--os-accent-3))' }}
                  />
                ))}
              </div>
            </div>
            <div className="text-[15px] sm:text-[17px] font-bold text-white truncate">
              {activeTrack ? activeTrack.name : 'Relaxing Local Player'}
            </div>
          </div>
          <button
            type="button"
            onClick={pickLocalFiles}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-semibold text-cyan-200 cursor-pointer shrink-0"
            title="Add local audio files"
            style={{ color: 'var(--os-accent-3)' }}
          >
            <Plus className="w-3 h-3" />
            <span>Add</span>
          </button>
        </div>

        {/* 4 Controls: Prev, Play/Pause, Next, Shuffle + Volume */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={prev}
              disabled={!tracks.length}
              className="p-2 sm:p-2.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white cursor-pointer"
              aria-label="Previous track"
            >
              <SkipBack className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={tracks.length ? togglePlay : pickLocalFiles}
              className="p-2.5 sm:p-3 rounded-xl text-white cursor-pointer"
              style={{
                background: 'linear-gradient(90deg, var(--os-accent-3), var(--os-accent-1))',
                boxShadow: '0 4px 16px var(--os-glow-1)',
              }}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="w-4 h-4 sm:w-[18px] sm:h-[18px]" /> : <Play className="w-4 h-4 sm:w-[18px] sm:h-[18px] fill-white" />}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={next}
              disabled={!tracks.length}
              className="p-2 sm:p-2.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white cursor-pointer"
              aria-label="Next track"
            >
              <SkipForward className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={toggleShuffle}
              className={`p-2 sm:p-2.5 rounded-xl cursor-pointer transition-colors ${
                shuffle ? '' : 'bg-white/10 hover:bg-white/20'
              }`}
              style={{
                color: 'var(--os-text-primary)',
                backgroundColor: shuffle ? 'var(--os-accent-2)' : undefined,
                boxShadow: shuffle ? '0 0 12px var(--os-glow-2)' : undefined,
              }}
              aria-label="Toggle shuffle"
              title="Shuffle"
            >
              <Shuffle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </motion.button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 sm:pl-2 sm:border-l sm:border-white/15 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setVolume(volume > 0 ? 0 : 0.7)}
              className="hover:text-white cursor-pointer"
              aria-label="Mute or unmute"
              style={{ color: 'var(--os-accent-3)' }}
            >
              {volume === 0 ? <VolumeX className="w-4 h-4 sm:w-[18px] sm:h-[18px]" /> : <Volume2 className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => setVolume(e.target.value)}
              className="flex-1 sm:flex-none sm:w-28 accent-cyan-400 cursor-pointer"
              aria-label="Volume"
            />
          </div>
        </div>
      </div>
      </div>
    </motion.div>
  );
}
