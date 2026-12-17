import React, { useEffect, useMemo, useState } from 'react';
import { Monitor, RefreshCw, Trash2, Shield } from 'lucide-react';

function formatDuration(totalSeconds) {
  const sec = Math.max(0, Math.round(totalSeconds || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${sec}s`;
}

const CAT_COLORS = {
  Coding: 'bg-cyan-500',
  Productivity: 'bg-indigo-500',
  Browsing: 'bg-amber-500',
  Communication: 'bg-emerald-500',
  Media: 'bg-pink-500',
  Other: 'bg-slate-500',
};

export function ScreenTimeView() {
  const [stats, setStats] = useState({ enabled: true, today: '', todayApps: [], dailyTotals: [] });
  const [loading, setLoading] = useState(true);

  const loadStats = async () => {
    setLoading(true);
    try {
      const res = await window.osApi?.screenTime?.getStats?.(7);
      if (res) setStats(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const toggleTracking = async () => {
    const next = await window.osApi.screenTime.setEnabled(!stats.enabled);
    setStats((prev) => ({ ...prev, enabled: next }));
  };

  const handleClear = async () => {
    if (!window.confirm('Clear all locally recorded screen-time history?')) return;
    const res = await window.osApi.screenTime.clear();
    if (res) setStats(res);
  };

  const totalTodaySec = useMemo(
    () => stats.todayApps.reduce((acc, a) => acc + (a.seconds || 0), 0),
    [stats.todayApps]
  );

  const categoryTotals = useMemo(() => {
    const map = new Map();
    for (const app of stats.todayApps) {
      map.set(app.category, (map.get(app.category) || 0) + (app.seconds || 0));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [stats.todayApps]);

  return (
    <div className="pb-20 md:pb-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
            <Monitor className="w-6 h-6 text-sky-400" />
            <span>Screen-Time Tracker</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            100% local active-app usage analytics stored in SQLite — never leaves your PC.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleTracking}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              stats.enabled ? 'bg-emerald-600/80 text-white' : 'glass-pill text-slate-300'
            }`}
          >
            {stats.enabled ? 'Tracking: ON' : 'Tracking: PAUSED'}
          </button>
          <button
            type="button"
            onClick={loadStats}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-pill text-xs text-sky-200 hover:text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-pill text-xs text-rose-300 hover:text-rose-200 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">Today&apos;s Tracked Time</p>
          <p className="font-display text-3xl font-bold text-white mt-1">{formatDuration(totalTodaySec)}</p>
          <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-emerald-400" />
            <span>Sampled every 15s locally</span>
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5 md:col-span-2 space-y-2.5">
          <p className="text-xs font-semibold text-slate-300">Category Breakdown (Today)</p>
          {categoryTotals.length === 0 ? (
            <p className="text-xs text-slate-400">
              {loading ? 'Loading...' : 'No active window samples yet today — keep using apps and refresh in ~15 seconds.'}
            </p>
          ) : (
            <div className="space-y-2">
              {categoryTotals.map(([cat, sec]) => {
                const pct = totalTodaySec > 0 ? Math.round((sec / totalTodaySec) * 100) : 0;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-200">{cat}</span>
                      <span className="text-slate-400">{formatDuration(sec)} ({pct}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className={`h-full rounded-full ${CAT_COLORS[cat] || 'bg-slate-500'}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Top Apps */}
      <div className="glass-card rounded-2xl p-5 space-y-3">
        <h2 className="font-display text-sm font-semibold text-white">Top Applications Today</h2>
        {stats.todayApps.length === 0 ? (
          <p className="text-xs text-slate-400">No app usage recorded for today yet.</p>
        ) : (
          <div className="space-y-2">
            {stats.todayApps.map((app) => {
              const pct = totalTodaySec > 0 ? Math.round((app.seconds / totalTodaySec) * 100) : 0;
              return (
                <div key={app.app_name} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{app.app_name}</p>
                    <p className="text-[10px] text-slate-400 truncate">{app.category} · {app.last_title || 'Active window'}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold text-sky-300">{formatDuration(app.seconds)}</p>
                    <p className="text-[10px] text-slate-500">{pct}%</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
