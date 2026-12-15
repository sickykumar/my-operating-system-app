import { motion } from 'framer-motion';

export function HeroWave3D() {
  return (
    <div
      className="pointer-events-none relative w-full h-full overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Ambient radial lighting */}
      <div className="absolute -right-8 -top-10 w-64 h-64 rounded-full bg-blue-500/20 blur-[55px]" />
      <div className="absolute right-16 top-4 w-48 h-48 rounded-full bg-violet-500/20 blur-[50px]" />

      {/* Flowing 3D glass ribbon SVG */}
      <motion.svg
        viewBox="0 0 420 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full opacity-90"
        initial={{ opacity: 0.75, y: 4 }}
        animate={{ opacity: [0.78, 0.95, 0.78], y: [4, -3, 4] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
      >
        <defs>
          <linearGradient id="waveRibbon1" x1="20" y1="140" x2="390" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.05" />
            <stop offset="35%" stopColor="#60A5FA" stopOpacity="0.55" />
            <stop offset="70%" stopColor="#8B5CF6" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id="waveRibbon2" x1="40" y1="160" x2="380" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.05" />
            <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.45" />
            <stop offset="80%" stopColor="#A78BFA" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.05" />
          </linearGradient>
          <filter id="waveGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        <path
          d="M10 148C85 152 135 55 215 62C295 69 325 135 410 42"
          stroke="url(#waveRibbon1)"
          strokeWidth="26"
          strokeLinecap="round"
          filter="url(#waveGlow)"
        />
        <path
          d="M25 128C105 142 155 40 235 52C315 64 345 112 405 26"
          stroke="url(#waveRibbon2)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M0 162C95 158 148 74 228 80C308 86 338 140 418 58"
          stroke="rgba(191, 219, 254, 0.32)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </motion.svg>
    </div>
  );
}
