import React, { useEffect, useState } from 'react';
import { Activity, BookOpen, Check, Layers, Timer } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

const PRESETS = [
  { id: 'work', label: 'Work', description: 'Open your task list with a 50-minute focus preset.', icon: Layers, nav: 'tasks', focusMinutes: 50, openFocus: false },
  { id: 'study', label: 'Study', description: 'Open Memory with a 25-minute focus preset.', icon: BookOpen, nav: 'memory', focusMinutes: 25, openFocus: true },
  { id: 'focus', label: 'Deep Focus', description: 'Open Tasks and the 50-minute focus timer.', icon: Timer, nav: 'tasks', focusMinutes: 50, openFocus: true },
  { id: 'system', label: 'System Care', description: 'Open System Monitor for storage and device status.', icon: Activity, nav: 'system-monitor', focusMinutes: null, openFocus: false },
];

export function WorkspacesView() {
  const setActiveNav = useAppStore((s) => s.setActiveNav);
  const setFocusOpen = useAppStore((s) => s.setFocusOpen);
  const setFocusPresetMinutes = useAppStore((s) => s.setFocusPresetMinutes);
  const [selectedPreset, setSelectedPreset] = useState('work');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    window.osApi.data.getWorkspaceSettings()
      .then((settings) => setSelectedPreset(settings.selectedPreset))
      .catch((loadError) => setError(loadError.message || 'Unable to load workspace settings.'));
  }, []);

  const applyPreset = async (preset) => {
    setError('');
    setStatus('');
    try {
      await window.osApi.data.saveWorkspaceSettings({ selectedPreset: preset.id });
      setSelectedPreset(preset.id);
      setActiveNav(preset.nav);
      if (preset.focusMinutes) setFocusPresetMinutes(preset.focusMinutes);
      setFocusOpen(preset.openFocus);
      setStatus(`${preset.label} workspace applied.`);
    } catch (saveError) {
      setError(saveError.message || 'Unable to save workspace preset.');
    }
  };

  return (
    <div className="pb-20 md:pb-6 space-y-4">
      <header>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-white">Workspace Presets</h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-400">Jump into a focused area with one click. Your theme and data stay unchanged.</p>
      </header>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {PRESETS.map((preset) => {
          const Icon = preset.icon;
          const active = selectedPreset === preset.id;
          return (
            <article key={preset.id} className={`glass-card rounded-2xl border p-4 sm:p-5 ${active ? 'border-[var(--os-border-glow)]' : 'border-transparent'}`}>
              <div className="flex items-start gap-3">
                <span className="rounded-xl bg-blue-500/15 p-2.5 text-blue-200"><Icon className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-semibold text-white">{preset.label}</h2>
                    {active && <span className="inline-flex items-center gap-1 text-[10px] text-emerald-200"><Check className="h-3 w-3" /> Last used</span>}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{preset.description}</p>
                  <button type="button" onClick={() => applyPreset(preset)} className="mt-4 rounded-xl bg-blue-500/15 px-3 py-2 text-xs font-medium text-blue-100 hover:bg-blue-500/25">
                    Apply workspace
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {status && <p role="status" className="text-xs text-emerald-200">{status}</p>}
      {error && <p role="alert" className="text-xs text-rose-200">{error}</p>}
    </div>
  );
}
