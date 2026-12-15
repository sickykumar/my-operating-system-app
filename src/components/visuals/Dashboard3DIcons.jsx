import React, { useId } from 'react';
import { motion } from 'framer-motion';

export function Dashboard3DIcon({ type = 'tasks', size = 64 }) {
  const uid = useId().replace(/:/g, '');

  return (
    <motion.div
      animate={{ y: [0, -3, 0] }}
      transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
      whileHover={{ scale: 1.1, rotate: -3 }}
      className="relative flex items-center justify-center shrink-0 select-none"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 80 80" fill="none" className="w-full h-full drop-shadow-[0_10px_16px_rgba(0,0,0,0.45)]">
        <defs>
          <linearGradient id={`blue-${uid}`} x1="12" y1="10" x2="68" y2="70" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="45%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
          <linearGradient id={`violet-${uid}`} x1="16" y1="12" x2="64" y2="68" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DDD6FE" />
            <stop offset="50%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#4C1D95" />
          </linearGradient>
          <linearGradient id={`mint-${uid}`} x1="14" y1="14" x2="66" y2="66" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5EEAD4" />
            <stop offset="50%" stopColor="#14B8A6" />
            <stop offset="100%" stopColor="#0F766E" />
          </linearGradient>
          <linearGradient id={`gold-${uid}`} x1="20" y1="12" x2="60" y2="68" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="45%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
          <linearGradient id={`pink-${uid}`} x1="14" y1="14" x2="66" y2="68" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F9A8D4" />
            <stop offset="50%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#9D174D" />
          </linearGradient>
          <linearGradient id={`cobalt-${uid}`} x1="14" y1="14" x2="66" y2="68" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="50%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
        </defs>

        {type === 'tasks' && (
          <g transform="rotate(8 40 40)">
            {/* 3D Tilted Blue Calendar / Task Pad */}
            <rect x="16" y="18" width="48" height="48" rx="11" fill="#1E40AF" transform="translate(2 4)" />
            <rect x="16" y="16" width="48" height="48" rx="11" fill={`url(#blue-${uid})`} stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" />
            {/* Binder rings */}
            <rect x="26" y="11" width="6" height="12" rx="3" fill="#BFDBFE" />
            <rect x="48" y="11" width="6" height="12" rx="3" fill="#BFDBFE" />
            {/* Checkmark */}
            <path d="M29 42L37 50L52 34" stroke="#0F172A" strokeOpacity="0.35" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 1.5)" />
            <path d="M29 42L37 50L52 34" stroke="#DBEAFE" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}

        {type === 'projects' && (
          <g>
            {/* 3D Stacked Purple Isometric Layers */}
            <path d="M40 45L64 55L40 65L16 55L40 45Z" fill="#5B21B6" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
            <path d="M40 31L64 41L40 51L16 41L40 31Z" fill="#7C3AED" stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
            <path d="M40 16L64 26L40 36L16 26L40 16Z" fill={`url(#violet-${uid})`} stroke="rgba(255,255,255,0.75)" strokeWidth="1.2" />
          </g>
        )}

        {type === 'memory' && (
          <g>
            {/* 3D Sculpted Teal Brain */}
            <ellipse cx="40" cy="66" rx="18" ry="4" fill="rgba(0,0,0,0.35)" />
            <path
              d="M27 50C20 50 15 44 15 37C15 33 17 29 20 27C20 21 25 16 32 16C35 16 38 17 40 19C42 17 45 16 48 16C55 16 60 21 60 27C63 29 65 33 65 37C65 44 60 50 53 50H46V57C46 60 43 62 40 62C37 62 34 60 34 57V50H27Z"
              fill={`url(#mint-${uid})`}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.2"
            />
            <path d="M40 20V50" stroke="#0F766E" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M26 30C29 28 33 29 34 32M54 30C51 28 47 29 46 32M24 40C28 39 32 41 33 44M56 40C52 39 48 41 47 44" stroke="#99F6E4" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {type === 'reminders' && (
          <g transform="rotate(-8 40 40)">
            {/* 3D Glossy Golden Bell */}
            <path
              d="M40 15C31 15 24 22 24 31V44L17 52C16 53.5 17 56 19 56H61C63 56 64 53.5 63 52L56 44V31C56 22 49 15 40 15Z"
              fill={`url(#gold-${uid})`}
              stroke="rgba(255,255,255,0.55)"
              strokeWidth="1.2"
            />
            <circle cx="40" cy="14" r="3.5" fill="#FEF08A" />
            <path d="M34 56C34 60 36.7 63 40 63C43.3 63 46 60 46 56H34Z" fill="#D97706" />
            <ellipse cx="32" cy="28" rx="3" ry="8" transform="rotate(12 32 28)" fill="rgba(255,255,255,0.45)" />
          </g>
        )}

        {type === 'notes' && (
          <g>
            {/* 3D Pink Folder with Document Pages */}
            <path d="M20 22C20 19 22.5 17 25.5 17H36L41 22H58C61 22 63 24 63 27V56C63 59 61 61 58 61H25C22 61 20 59 20 56V22Z" fill="#9D174D" />
            <rect x="26" y="19" width="32" height="28" rx="4" fill="#FBCFE8" transform="rotate(-4 42 33)" />
            <line x1="31" y1="26" x2="51" y2="25" stroke="#EC4899" strokeWidth="2" strokeLinecap="round" />
            <line x1="31" y1="32" x2="47" y2="31" stroke="#EC4899" strokeWidth="2" strokeLinecap="round" />
            <path d="M16 30C16 27.5 18 26 20.5 26H56.5C59 26 61 27.5 61 30L58 58C57.8 60 56 61.5 54 61.5H21C19 61.5 17.2 60 17 58L16 30Z" fill={`url(#pink-${uid})`} stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" />
          </g>
        )}

        {type === 'vault' && (
          <g>
            {/* 3D Isometric Safe / Vault Box */}
            <rect x="17" y="18" width="46" height="44" rx="10" fill="#1E3A8A" transform="translate(3 4)" />
            <rect x="16" y="16" width="46" height="44" rx="10" fill={`url(#cobalt-${uid})`} stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" />
            <rect x="23" y="23" width="32" height="30" rx="6" fill="rgba(15,23,42,0.35)" stroke="rgba(191,219,254,0.4)" strokeWidth="1" />
            {/* Combination Dial */}
            <circle cx="39" cy="38" r="9.5" fill="#93C5FD" stroke="#EFF6FF" strokeWidth="1.5" />
            <circle cx="39" cy="38" r="4.5" fill="#1E40AF" />
            {/* Feet */}
            <rect x="22" y="60" width="7" height="4" rx="2" fill="#1E3A8A" />
            <rect x="49" y="60" width="7" height="4" rx="2" fill="#1E3A8A" />
          </g>
        )}
      </svg>
    </motion.div>
  );
}

export function QuickCapture3DIllustration() {
  return (
    <motion.svg
      viewBox="0 0 150 105"
      fill="none"
      className="w-[120px] sm:w-[140px] h-auto drop-shadow-[0_12px_20px_rgba(0,0,0,0.5)] select-none"
      animate={{ y: [0, -3, 0] }}
      transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      aria-hidden="true"
    >
      {/* 3D Tray Base */}
      <path d="M24 62L75 40L128 62L77 88L24 62Z" fill="#312E81" />
      <path d="M24 62L77 88V98L24 72V62Z" fill="#1E1B4B" />
      <path d="M128 62L77 88V98L128 72V62Z" fill="#3730A3" />
      {/* 4 Floating 3D Cards inside Tray */}
      <rect x="40" y="24" width="30" height="30" rx="7" transform="rotate(-12 40 24)" fill="#38BDF8" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" />
      <rect x="64" y="12" width="32" height="32" rx="7" transform="rotate(6 64 12)" fill="#A855F7" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" />
      <rect x="55" y="34" width="32" height="32" rx="7" transform="rotate(-4 55 34)" fill="#FB923C" stroke="rgba(255,255,255,0.7)" strokeWidth="1.2" />
      <rect x="86" y="28" width="28" height="28" rx="7" transform="rotate(14 86 28)" fill="#EC4899" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" />
    </motion.svg>
  );
}

export function TodaysWork3DIllustration() {
  return (
    <motion.svg
      viewBox="0 0 130 115"
      fill="none"
      className="w-[100px] sm:w-[116px] h-auto drop-shadow-[0_12px_20px_rgba(0,0,0,0.5)] select-none"
      animate={{ y: [0, -3, 0] }}
      transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
      aria-hidden="true"
    >
      {/* 3D Glowing Hourglass */}
      <rect x="26" y="16" width="38" height="7" rx="3.5" fill="#8B5CF6" />
      <rect x="26" y="88" width="38" height="7" rx="3.5" fill="#6D28D9" />
      <path d="M32 23H58L45 55L32 23Z" fill="rgba(196,181,253,0.35)" stroke="#DDD6FE" strokeWidth="1.2" />
      <path d="M45 55L58 88H32L45 55Z" fill="rgba(244,114,182,0.45)" stroke="#F9A8D4" strokeWidth="1.2" />
      <path d="M36 88L45 72L54 88H36Z" fill="#EC4899" />
      {/* 3D Mini Checklist Pad */}
      <g transform="rotate(10 88 76)">
        <rect x="68" y="48" width="40" height="48" rx="8" fill="#DDD6FE" stroke="#FFFFFF" strokeWidth="1.2" />
        <line x1="78" y1="62" x2="98" y2="62" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="78" y1="72" x2="96" y2="72" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="78" y1="82" x2="92" y2="82" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </motion.svg>
  );
}
