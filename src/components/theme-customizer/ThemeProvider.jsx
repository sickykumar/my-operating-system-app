import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { THEMES } from './themes';

const STORAGE_KEY = 'os-theme-customizer-prefs';

export const FONT_OPTIONS = [
  { id: 'inter', label: 'Inter (Clean)', stack: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" },
  { id: 'jakarta', label: 'Plus Jakarta', stack: "'Plus Jakarta Sans', 'Inter', sans-serif" },
  { id: 'space', label: 'Space Grotesk', stack: "'Space Grotesk', 'Inter', sans-serif" },
  { id: 'poppins', label: 'Poppins', stack: "'Poppins', 'Inter', sans-serif" },
  { id: 'mono', label: 'JetBrains Mono', stack: "'JetBrains Mono', monospace" },
];

export const FONT_SIZES = [
  { id: 'sm', label: 'Compact', px: '14px' },
  { id: 'md', label: 'Default', px: '16px' },
  { id: 'lg', label: 'Large', px: '17px' },
  { id: 'xl', label: 'XL', px: '18px' },
];

export const RADIUS_OPTIONS = [
  { id: 'sharp', label: 'Crisp', value: '10px' },
  { id: 'balanced', label: 'Balanced', value: '16px' },
  { id: 'pill', label: 'Soft', value: '22px' },
];

export const BLUR_OPTIONS = [
  { id: 'low', label: 'Subtle', value: '10px' },
  { id: 'mid', label: 'Glass', value: '20px' },
  { id: 'high', label: 'Deep', value: '30px' },
];

const DEFAULT_PREFS = {
  themeId: 'midnight-aurora',
  customAccent: null,
  motionMode: '3d',
  fontId: 'inter',
  fontSizeId: 'md',
  radiusId: 'balanced',
  blurId: 'mid',
};

const ThemeContext = createContext(null);

function hexToRgba(hex, alpha) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return `rgba(59, 130, 246, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function applyThemeToRoot(theme, prefs) {
  if (typeof document === 'undefined' || !theme) return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme.id);
  root.setAttribute('data-motion', prefs.motionMode);
  root.style.colorScheme = theme.mode;
  root.classList.toggle('dark', theme.mode === 'dark');
  root.classList.toggle('light', theme.mode === 'light');

  Object.entries(theme.vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
  root.style.setProperty(
    '--os-bg-input',
    theme.mode === 'light' ? 'rgba(255, 255, 255, 0.88)' : 'rgba(255, 255, 255, 0.05)'
  );
  root.style.setProperty('--os-bg-select', theme.mode === 'light' ? '#ffffff' : '#0d1428');

  if (prefs.customAccent) {
    root.style.setProperty('--os-accent-1', prefs.customAccent);
    root.style.setProperty('--os-glow-1', hexToRgba(prefs.customAccent, 0.24));
    root.style.setProperty('--os-border-glow', hexToRgba(prefs.customAccent, 0.45));
    root.style.setProperty(
      '--os-pill-active-bg',
      `linear-gradient(90deg, ${hexToRgba(prefs.customAccent, 0.36)} 0%, ${hexToRgba(prefs.customAccent, 0.12)} 75%, transparent 100%)`
    );
    root.style.setProperty('--os-pill-active-border', hexToRgba(prefs.customAccent, 0.42));
    root.style.setProperty('--os-pill-active-shadow', `0 8px 24px -6px ${hexToRgba(prefs.customAccent, 0.48)}`);
  }

  const font = FONT_OPTIONS.find((f) => f.id === prefs.fontId) || FONT_OPTIONS[0];
  const size = FONT_SIZES.find((s) => s.id === prefs.fontSizeId) || FONT_SIZES[1];
  const radius = RADIUS_OPTIONS.find((r) => r.id === prefs.radiusId) || RADIUS_OPTIONS[1];
  const blur = BLUR_OPTIONS.find((b) => b.id === prefs.blurId) || BLUR_OPTIONS[1];

  root.style.setProperty('--os-font-family', font.stack);
  root.style.setProperty('--os-font-size', size.px);
  root.style.setProperty('--os-radius', radius.value);
  root.style.setProperty('--os-blur', blur.value);
  root.style.fontSize = size.px;
}

export function ThemeProvider({ children, defaultThemeId = 'midnight-aurora' }) {
  const [prefs, setPrefs] = useState(() => {
    const base = { ...DEFAULT_PREFS, themeId: defaultThemeId };
    if (typeof window === 'undefined') return base;
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return saved ? { ...base, ...saved } : base;
    } catch (error) {
      console.error('Unable to load saved theme preferences:', error);
      return base;
    }
  });
  const prefsRef = useRef(prefs);

  const updatePrefs = useCallback((update) => {
    const nextPrefs = update(prefsRef.current);
    prefsRef.current = nextPrefs;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextPrefs));
    } catch (error) {
      console.error('Unable to save theme preferences:', error);
    }
    setPrefs(nextPrefs);
  }, []);

  const activeTheme = useMemo(
    () => THEMES.find((t) => t.id === prefs.themeId) || THEMES[0],
    [prefs.themeId]
  );

  useEffect(() => {
    applyThemeToRoot(activeTheme, prefs);
  }, [activeTheme, prefs]);

  const value = useMemo(
    () => ({
      themeId: activeTheme.id,
      activeTheme,
      themes: THEMES,
      prefs,
      setTheme: (id) => updatePrefs((p) => ({ ...p, themeId: id, customAccent: null })),
      setCustomAccent: (hex) => updatePrefs((p) => ({ ...p, customAccent: hex })),
      setMotionMode: (mode) => updatePrefs((p) => ({ ...p, motionMode: mode })),
      setFontId: (fontId) => updatePrefs((p) => ({ ...p, fontId })),
      setFontSizeId: (fontSizeId) => updatePrefs((p) => ({ ...p, fontSizeId })),
      setRadiusId: (radiusId) => updatePrefs((p) => ({ ...p, radiusId })),
      setBlurId: (blurId) => updatePrefs((p) => ({ ...p, blurId })),
      resetAll: () => updatePrefs(() => ({ ...DEFAULT_PREFS, themeId: defaultThemeId })),
    }),
    [activeTheme, prefs, defaultThemeId, updatePrefs]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside a ThemeProvider');
  }
  return ctx;
}
