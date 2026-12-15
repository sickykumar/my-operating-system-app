import React, { useEffect, useState } from 'react';
import { BellRing, Clock3, Sparkles } from 'lucide-react';

export function AutomationsView() {
  const [settings, setSettings] = useState({
    dailyBriefingEnabled: false,
    dailyBriefingTime: '08:30',
    taskCompletionNotifications: false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    window.osApi.data.getAutomationSettings()
      .then(setSettings)
      .catch((loadError) => setError(loadError.message || 'Unable to load automation rules.'));
  }, []);

  const save = async (updates) => {
    setSaving(true);
    setError('');
    setStatus('');
    try {
      const saved = await window.osApi.data.saveAutomationSettings(updates);
      setSettings(saved);
      setStatus('Automation rule saved.');
    } catch (saveError) {
      setError(saveError.message || 'Unable to save automation rule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-20 md:pb-6 space-y-4">
      <header>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-white">Safe Automations</h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-400">Local, reversible rules. They only send notifications; they never run shell commands or change Windows settings.</p>
      </header>

      <section className="glass-card space-y-4 rounded-2xl p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-cyan-500/15 p-2.5 text-cyan-200"><Clock3 className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-white">Daily work briefing</h2>
            <p className="mt-1 text-xs text-slate-400">Once a day, show pending task and next-24-hour reminder counts.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-200">
                <input type="checkbox" checked={settings.dailyBriefingEnabled} disabled={saving} onChange={(event) => save({ dailyBriefingEnabled: event.target.checked })} className="accent-cyan-500" />
                Enable daily briefing
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-slate-300">
                <span>At</span>
                <input type="time" value={settings.dailyBriefingTime} disabled={saving || !settings.dailyBriefingEnabled} onChange={(event) => setSettings((current) => ({ ...current, dailyBriefingTime: event.target.value }))} onBlur={() => save({ dailyBriefingTime: settings.dailyBriefingTime })} className="rounded-lg border border-white/10 bg-[#0d1428] px-2 py-1 text-xs text-white disabled:opacity-50" />
              </label>
            </div>
          </div>
        </div>
      </section>

      <section className="glass-card space-y-4 rounded-2xl p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-violet-500/15 p-2.5 text-violet-200"><Sparkles className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-white">Task completion notification</h2>
            <p className="mt-1 text-xs text-slate-400">Show a native notification when you mark a task complete.</p>
            <label className="mt-3 inline-flex items-center gap-2 text-xs text-slate-200">
              <input type="checkbox" checked={settings.taskCompletionNotifications} disabled={saving} onChange={(event) => save({ taskCompletionNotifications: event.target.checked })} className="accent-violet-500" />
              Enable task completion alerts
            </label>
          </div>
          <BellRing className="h-4 w-4 shrink-0 text-slate-500" />
        </div>
      </section>

      <div className="rounded-xl border border-amber-300/10 bg-amber-400/[0.04] p-3 text-[11px] leading-relaxed text-amber-100/80">
        All automations can be disabled here, and all notifications also respect the global pause setting and Windows notification permissions.
      </div>
      {status && <p role="status" className="text-xs text-emerald-200">{status}</p>}
      {error && <p role="alert" className="text-xs text-rose-200">{error}</p>}
    </div>
  );
}
