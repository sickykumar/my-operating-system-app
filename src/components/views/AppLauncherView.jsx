import React, { useEffect, useMemo, useState } from 'react';
import { AppWindow, Play, RefreshCw, Search } from 'lucide-react';

export function AppLauncherView() {
  const [apps, setApps] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [launchingId, setLaunchingId] = useState('');

  const loadApps = async (forceRefresh = false) => {
    setLoading(true);
    setError('');
    try {
      const result = await window.osApi.appLauncher.list(forceRefresh);
      setApps(result);
    } catch (loadError) {
      setError(loadError.message || 'Unable to load installed apps.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApps();
  }, []);

  const filteredApps = useMemo(() => {
    const term = query.trim().toLowerCase();
    return apps.filter((app) => !term || app.name.toLowerCase().includes(term));
  }, [apps, query]);

  const launch = async (app) => {
    setLaunchingId(app.appId);
    setError('');
    try {
      await window.osApi.appLauncher.launch(app.appId);
    } catch (launchError) {
      setError(launchError.message || `Unable to launch ${app.name}.`);
    } finally {
      setLaunchingId('');
    }
  };

  return (
    <div className="pb-20 md:pb-6 space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">App Launcher</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">Search and launch apps registered in the Windows Start menu.</p>
        </div>
        <button type="button" onClick={() => loadApps(true)} disabled={loading} className="inline-flex items-center gap-2 self-start rounded-xl glass-pill px-3 py-2 text-xs text-slate-200 hover:text-white disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh apps
        </button>
      </header>

      <label className="relative block">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find an installed app…" className="w-full rounded-2xl glass-pill py-3 pl-10 pr-4 text-sm text-white placeholder-slate-400 outline-hidden" />
      </label>

      {error && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</p>}
      {loading && apps.length === 0 ? (
        <div role="status" className="glass-card rounded-2xl p-8 text-center text-xs text-slate-400">Reading installed apps…</div>
      ) : filteredApps.length === 0 ? (
        <div className="glass-card rounded-2xl p-8 text-center text-xs text-slate-400">No matching Start-menu apps found.</div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredApps.map((app) => (
            <article key={app.appId} className="glass-card flex min-w-0 items-center justify-between gap-3 rounded-2xl p-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-200"><AppWindow className="h-5 w-5" /></span>
                <h2 className="truncate text-sm font-medium text-white">{app.name}</h2>
              </div>
              <button type="button" onClick={() => launch(app)} disabled={Boolean(launchingId)} aria-label={`Launch ${app.name}`} className="rounded-xl bg-cyan-500/15 p-2 text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50">
                {launchingId === app.appId ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
