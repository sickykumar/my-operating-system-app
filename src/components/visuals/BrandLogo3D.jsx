import React from 'react';

export function BrandLogo3D({ size = 36 }) {
  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Ambient outer glow */}
      <div className="absolute inset-0 rounded-xl bg-blue-500/35 blur-md" />
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative w-full h-full drop-shadow-[0_4px_12px_rgba(59,130,246,0.55)]"
      >
        <defs>
          <linearGradient id="osHexTop" x1="8" y1="4" x2="40" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#818CF8" />
          </linearGradient>
          <linearGradient id="osHexLeft" x1="6" y1="14" x2="24" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
          <linearGradient id="osHexRight" x1="42" y1="14" x2="24" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#312E81" />
          </linearGradient>
          <linearGradient id="osCore" x1="18" y1="16" x2="30" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        {/* Outer 3D Hexagon Cube */}
        <path d="M24 4L41 13.8V34.2L24 44L7 34.2V13.8L24 4Z" fill="url(#osHexRight)" stroke="rgba(191,219,254,0.45)" strokeWidth="1.2" />
        <path d="M24 4L41 13.8L24 23.6L7 13.8L24 4Z" fill="url(#osHexTop)" />
        <path d="M7 13.8L24 23.6V44L7 34.2V13.8Z" fill="url(#osHexLeft)" />
        {/* Inner glowing core */}
        <path d="M24 15L32 19.6V28.8L24 33.4L16 28.8V19.6L24 15Z" fill="#0B1226" stroke="url(#osCore)" strokeWidth="1.4" />
        <circle cx="24" cy="24.2" r="2.6" fill="#60A5FA" />
      </svg>
    </div>
  );
}
