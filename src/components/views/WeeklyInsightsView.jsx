import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Clock3, RefreshCw, Target } from 'lucide-react';

export function WeeklyInsightsView() {
  const [days, setDays] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadHistory = async () => {
    setLoading(true);
    setError('');
    try {
      setDays(await window.osApi.data.getWeeklyWorkHistory());
    } catch (loadError) {
      setError(loadError.message || 'Unable to load weekly work history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const totals = useMemo(() => days.reduce((sum, day) => ({
    tasks: sum.tasks + day.completedCount,
    focus: sum.focus + day.focusMinutes,
  }), { tasks: 0, focus: 0 }), [days]);
  const maxTasks = Math.max(1, ...days.map((day) => day.completedCount));
  const maxFocus = Math.max(1, ...days.map((day) => day.focusMinutes));

  return (
    <div className="pb-20 md:pb-6 space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">Weekly Insights</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">A local summary of completed tasks and logged focus sessions over the last seven days.</p>
        </div>
        <button type="button" onClick={loadHistory} disabled={loading} className="inline-flex items-center gap-2 self-start rounded-xl glass-pill px-3 py-2 text-xs text-slate-200 hover:text-white disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </header>

      {error && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</p>}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label="Weekly totals">
        <div className="glass-card flex items-center gap-3 rounded-2xl p-4">
          <span className="rounded-xl bg-blue-500/15 p-2.5 text-blue-200"><Target className="h-5 w-5" /></span>
          <div><p className="text-[11px] text-slate-400">Tasks completed</p><p className="font-display text-xl font-semibold text-white tabular-nums">{totals.tasks}</p></div>
        </div>
        <div className="glass-card flex items-center gap-3 rounded-2xl p-4">
          <span className="rounded-xl bg-violet-500/15 p-2.5 text-violet-200"><Clock3 className="h-5 w-5" /></span>
          <div><p className="text-[11px] text-slate-400">Focus minutes</p><p className="font-display text-xl font-semibold text-white tabular-nums">{totals.focus}</p></div>
        </div>
      </section>

      <section className="glass-card rounded-2xl p-4 sm:p-6">
        <div className="mb-5 flex items-center gap-2"><BarChart3 className="h-4 w-4 text-cyan-300" /><h2 className="font-display text-sm font-semibold text-white">Daily activity</h2></div>
        {loading && days.length === 0 ? (
          <div role="status" className="py-12 text-center text-xs text-slate-400">Loading weekly activity…</div>
        ) : (
          <div className="grid grid-cols-7 gap-2 sm:gap-4">
            {days.map((day) => {
              const date = new Date(`${day.day}T12:00:00`);
              return (
                <div key={day.day} className="min-w-0 text-center">
                  <p className="text-[9px] text-slate-400 sm:text-[11px]">{date.toLocaleDateString(undefined, { weekday: 'short' })}</p>
                  <div className="mt-3 flex h-36 items-end justify-center gap-1 rounded-xl bg-white/[0.025] px-1 pb-2 sm:gap-1.5">
                    <div className="w-2.5 rounded-t-md sm:w-4" style={{ height: day.completedCount ? `${Math.max(4, (day.completedCount / maxTasks) * 100)}%` : '0%', background: 'linear-gradient(to top, var(--os-accent-1), var(--os-accent-2))' }} title={`${day.completedCount} tasks`} />
                    <div className="w-2.5 rounded-t-md sm:w-4" style={{ height: day.focusMinutes ? `${Math.max(4, (day.focusMinutes / maxFocus) * 100)}%` : '0%', background: 'linear-gradient(to top, var(--os-accent-3), var(--os-accent-2))' }} title={`${day.focusMinutes} focus minutes`} />
                  </div>
                  <p className="mt-2 text-[9px] text-slate-300 tabular-nums sm:text-[10px]">{day.completedCount} tasks</p>
                  <p className="text-[9px] text-slate-500 tabular-nums sm:text-[10px]">{day.focusMinutes} min</p>
                </div>
              );
            })}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-4 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-xs" style={{ backgroundColor: 'var(--os-accent-1)' }} />Tasks</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-xs" style={{ backgroundColor: 'var(--os-accent-3)' }} />Focus minutes</span>
        </div>
      </section>
    </div>
  );
}
