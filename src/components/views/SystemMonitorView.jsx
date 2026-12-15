import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Battery,
  Cpu,
  FolderOpen,
  HardDrive,
  Network,
  RefreshCw,
  Search,
  Trash2,
  Zap,
} from 'lucide-react';

const REFRESH_INTERVAL_MS = 5000;
const STORAGE_CACHE_MS = 60_000;
let cachedStorageOverview = null;
let storageOverviewCachedAt = 0;
let storageOverviewRequest = null;

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

function percentage(value) {
  return Number.isFinite(value) ? `${Math.round(value)}%` : '—';
}

function formatBatteryCapacity(value) {
  return Number.isFinite(value) && value > 0
    ? `${Math.round(value).toLocaleString()} mWh`
    : 'Unavailable';
}

function ProgressBar({ value, color = 'bg-blue-400' }) {
  const safeValue = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  return (
    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${safeValue}%` }} />
    </div>
  );
}

export function SystemMonitorView() {
  const [snapshot, setSnapshot] = useState(null);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState('memoryBytes');
  const [sortDirection, setSortDirection] = useState('desc');
  const [error, setError] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [endingPid, setEndingPid] = useState(null);
  const [storageOverview, setStorageOverview] = useState(null);
  const [storageError, setStorageError] = useState('');
  const [storageMessage, setStorageMessage] = useState('');
  const [isStorageLoading, setIsStorageLoading] = useState(false);
  const [isCleaningTemp, setIsCleaningTemp] = useState(false);
  const refreshInFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (refreshInFlight.current) return;
    const api = window.osApi?.systemMonitor;
    if (!api?.getSnapshot) {
      setError('System Monitor is available in the desktop application.');
      return;
    }

    refreshInFlight.current = true;
    setIsRefreshing(true);
    setError('');
    try {
      setSnapshot(await api.getSnapshot());
    } catch (refreshError) {
      setError(refreshError.message || 'Unable to read Windows system information.');
    } finally {
      refreshInFlight.current = false;
      setIsRefreshing(false);
    }
  }, []);

  const loadStorageOverview = useCallback(async (forceRefresh = false) => {
    const api = window.osApi?.storage;
    if (!api?.getOverview) {
      setStorageError('Storage tools are available in the desktop application.');
      return;
    }

    if (!forceRefresh && cachedStorageOverview && Date.now() - storageOverviewCachedAt < STORAGE_CACHE_MS) {
      setStorageOverview(cachedStorageOverview);
      return;
    }

    setIsStorageLoading(true);
    setStorageError('');
    const request = storageOverviewRequest || (
      forceRefresh && api.refreshOverview ? api.refreshOverview() : api.getOverview()
    );
    storageOverviewRequest = request;
    try {
      const overview = await request;
      cachedStorageOverview = overview;
      storageOverviewCachedAt = Date.now();
      setStorageOverview(overview);
    } catch (overviewError) {
      setStorageError(overviewError.message || 'Unable to scan temporary folders and AppData.');
    } finally {
      if (storageOverviewRequest === request) storageOverviewRequest = null;
      setIsStorageLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    loadStorageOverview();
    const timer = setInterval(refresh, REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [refresh, loadStorageOverview]);

  const visibleProcesses = useMemo(() => {
    const term = search.trim().toLowerCase();
    const rows = (snapshot?.processes || []).filter((item) =>
      !term || item.name.toLowerCase().includes(term) || String(item.id).includes(term)
    );
    return rows.sort((a, b) => {
      const left = a[sortKey];
      const right = b[sortKey];
      const comparison = typeof left === 'string'
        ? left.localeCompare(right)
        : (Number(left) || 0) - (Number(right) || 0);
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [snapshot, search, sortKey, sortDirection]);

  const totalDiskBytes = (snapshot?.disks || []).reduce((sum, disk) => sum + (Number(disk.totalBytes) || 0), 0);
  const totalDiskFree = (snapshot?.disks || []).reduce((sum, disk) => sum + (Number(disk.freeBytes) || 0), 0);
  const cDrive = (snapshot?.disks || []).find((disk) => String(disk.name).toUpperCase() === 'C:');
  const cDriveTotalBytes = Number(cDrive?.totalBytes) || 0;
  const cDriveFreeBytes = Math.min(cDriveTotalBytes, Number(cDrive?.freeBytes) || 0);
  const cDriveUsedBytes = Math.max(0, cDriveTotalBytes - cDriveFreeBytes);
  const cDriveUsedPercent = cDriveTotalBytes
    ? Math.round((cDriveUsedBytes / cDriveTotalBytes) * 100)
    : 0;
  const cDriveAccentBreakOne = cDriveUsedPercent * 0.34;
  const cDriveAccentBreakTwo = cDriveUsedPercent * 0.68;
  const memoryPercent = snapshot?.memory?.totalBytes
    ? (snapshot.memory.usedBytes / snapshot.memory.totalBytes) * 100
    : null;
  const diskPercent = totalDiskBytes ? ((totalDiskBytes - totalDiskFree) / totalDiskBytes) * 100 : null;

  const chooseSort = (key) => {
    if (sortKey === key) {
      setSortDirection((direction) => direction === 'asc' ? 'desc' : 'asc');
      return;
    }
    setSortKey(key);
    setSortDirection(key === 'name' ? 'asc' : 'desc');
  };

  const endProcess = async (item) => {
    if (!item.canEnd) return;
    const shouldEnd = window.confirm(
      `End ${item.name} (PID ${item.id})? Unsaved work in this process may be lost.`
    );
    if (!shouldEnd) return;

    setEndingPid(item.id);
    setError('');
    try {
      await window.osApi.systemMonitor.endProcess(item.id);
      await refresh();
    } catch (endError) {
      setError(endError.message || `Unable to end ${item.name}.`);
    } finally {
      setEndingPid(null);
    }
  };

  const cleanTemporaryFiles = async () => {
    setIsCleaningTemp(true);
    setStorageError('');
    setStorageMessage('');
    try {
      const result = await window.osApi.storage.cleanTemp();
      if (result.canceled) {
        setStorageMessage('Cleanup canceled; no files were removed.');
      } else {
        const skipped = result.failedItems + result.skippedLinks;
        setStorageMessage(
          `${result.estimateComplete ? 'Freed' : 'Estimated freed'} ${formatBytes(result.bytesFreed)}. ${result.removedItems} temporary items removed${skipped ? `; ${skipped} locked or linked items skipped` : ''}.`
        );
        await loadStorageOverview(true);
      }
    } catch (cleanupError) {
      setStorageError(cleanupError.message || 'Unable to clean temporary files.');
    } finally {
      setIsCleaningTemp(false);
    }
  };

  const sortButton = (key, label) => (
    <button
      type="button"
      onClick={() => chooseSort(key)}
      className="inline-flex items-center gap-1 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-400 hover:text-white cursor-pointer"
    >
      {label}{sortKey === key ? (sortDirection === 'asc' ? ' ↑' : ' ↓') : ''}
    </button>
  );

  return (
    <div className="pb-20 md:pb-6 space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">System Monitor</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Live Windows resources, processes, disks, network adapters, battery, and startup apps.
          </p>
          {snapshot && (
            <p className="text-[10px] text-slate-500 mt-1">
              {snapshot.hostname} · Windows {snapshot.osRelease} · refreshed {new Date(snapshot.generatedAt).toLocaleTimeString()}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={isRefreshing}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl glass-pill text-xs font-medium text-slate-200 hover:text-white disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 break-words">
          {error}
        </div>
      )}

      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3" aria-label="System resource summary">
        {[
          { label: 'CPU usage', value: percentage(snapshot?.cpuPercent), detail: `${snapshot?.cpuCores || '—'} logical cores`, icon: Cpu },
          { label: 'Memory', value: snapshot ? `${formatBytes(snapshot.memory.usedBytes)} / ${formatBytes(snapshot.memory.totalBytes)}` : '—', detail: `${percentage(memoryPercent)} used`, icon: Activity },
          { label: 'Processes', value: snapshot?.processes.length ?? '—', detail: `${visibleProcesses.length} shown`, icon: Zap },
          { label: 'Storage', value: formatBytes(totalDiskBytes - totalDiskFree), detail: `${formatBytes(totalDiskFree)} free`, icon: HardDrive },
        ].map((item) => (
          <div key={item.label} className="glass-card rounded-2xl p-3.5 sm:p-4 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] sm:text-[11px] text-slate-400">{item.label}</p>
              <item.icon className="w-3.5 h-3.5 text-blue-300 shrink-0" />
            </div>
            <p className="mt-2 text-sm sm:text-base font-semibold text-white tabular-nums break-words">{item.value}</p>
            <p className="mt-0.5 text-[10px] text-slate-400">{item.detail}</p>
          </div>
        ))}
      </section>

      <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-4 min-w-0" aria-label="Storage cleanup and AppData usage">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-white">Storage cleanup</h2>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-1">
              Review temporary files and see which AppData folders use the most space.
            </p>
            {cDrive && (
              <p className="text-[10px] text-slate-500 mt-1">
                C: {formatBytes(Number(cDrive.freeBytes))} free of {formatBytes(Number(cDrive.totalBytes))}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={loadStorageOverview}
            disabled={isStorageLoading || isCleaningTemp}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-3 py-2 rounded-xl glass-pill text-xs font-medium text-slate-200 hover:text-white disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isStorageLoading ? 'animate-spin' : ''}`} />
            Scan storage
          </button>
        </div>

        <div className="rounded-xl bg-white/[0.035] border border-white/[0.06] p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center gap-2 mb-3">
            <HardDrive className="w-4 h-4 text-cyan-300 shrink-0" />
            <h3 className="text-xs font-semibold text-white">Storage Sense · C: drive</h3>
          </div>
          {cDriveTotalBytes > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="flex flex-col sm:flex-row items-center gap-4 min-w-0">
                <div className="relative w-32 h-36 shrink-0">
                  <div
                    aria-hidden="true"
                    className="absolute top-2 inset-x-0 w-32 h-32 rounded-full"
                    style={{
                      background: `conic-gradient(var(--os-accent-1) 0% ${cDriveAccentBreakOne}%, var(--os-accent-2) ${cDriveAccentBreakOne}% ${cDriveAccentBreakTwo}%, var(--os-accent-3) ${cDriveAccentBreakTwo}% ${cDriveUsedPercent}%, var(--os-border-subtle) ${cDriveUsedPercent}% 100%)`,
                      filter: 'brightness(0.42)',
                      transform: 'perspective(500px) rotateX(10deg) translateY(5px)',
                    }}
                  />
                  <div
                    role="img"
                    aria-label={`C drive ${cDriveUsedPercent}% used, ${formatBytes(cDriveFreeBytes)} free`}
                    className="absolute top-0 inset-x-0 w-32 h-32 rounded-full"
                    style={{
                      background: `conic-gradient(var(--os-accent-1) 0% ${cDriveAccentBreakOne}%, var(--os-accent-2) ${cDriveAccentBreakOne}% ${cDriveAccentBreakTwo}%, var(--os-accent-3) ${cDriveAccentBreakTwo}% ${cDriveUsedPercent}%, var(--os-border-subtle) ${cDriveUsedPercent}% 100%)`,
                      boxShadow: '0 14px 28px -12px var(--os-glow-1), inset 0 0 10px rgba(255,255,255,0.18)',
                      transform: 'perspective(500px) rotateX(10deg)',
                    }}
                  >
                    <div className="absolute inset-0 rounded-full bg-linear-to-br from-white/25 via-transparent to-black/20 pointer-events-none" />
                    <div
                      className="absolute inset-3 rounded-full border border-white/10 flex flex-col items-center justify-center"
                      style={{
                        background: 'linear-gradient(145deg, var(--os-surface-glass), var(--os-bg-deep))',
                        boxShadow: 'inset 0 3px 10px rgba(0,0,0,0.45), 0 2px 5px rgba(255,255,255,0.12)',
                      }}
                    >
                      <span className="text-xl font-bold text-white tabular-nums">{cDriveUsedPercent}%</span>
                      <span className="text-[10px] text-slate-400">used</span>
                    </div>
                  </div>
                </div>
                <div className="space-y-2 min-w-0 w-full">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="flex items-center gap-2 text-slate-300">
                      <span className="w-2 h-2 rounded-full bg-[var(--os-accent-1)] shrink-0" />
                      Used
                    </span>
                    <span className="text-slate-200 tabular-nums">{formatBytes(cDriveUsedBytes)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="flex items-center gap-2 text-slate-300">
                      <span className="w-2 h-2 rounded-full bg-slate-500 shrink-0" />
                      Free
                    </span>
                    <span className="text-slate-200 tabular-nums">{formatBytes(cDriveFreeBytes)}</span>
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Total capacity: {formatBytes(cDriveTotalBytes)}
                  </p>
                </div>
              </div>
              <div className="rounded-lg bg-[var(--os-bg-input)] p-3 min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-300">Cleanup candidates</p>
                <p className="mt-2 text-sm font-semibold text-white tabular-nums">
                  {storageOverview ? formatBytes(storageOverview.temporary.sizeBytes) : '—'}
                </p>
                <p className="text-[10px] text-slate-400">
                  {storageOverview
                    ? `${storageOverview.temporary.fileCount.toLocaleString()} temporary files`
                    : 'Temporary files are being scanned'}
                </p>
                <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                  Temp estimates are separate from used space; AppData is inspected separately and is never auto-deleted.
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">C: drive usage is not available yet.</p>
          )}
        </div>

        {storageError && (
          <div role="alert" className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 break-words">
            {storageError}
          </div>
        )}
        {storageMessage && (
          <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200 break-words">
            {storageMessage}
          </p>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="rounded-xl bg-white/[0.035] border border-white/[0.06] p-3.5 sm:p-4 min-w-0 space-y-3">
            <div className="flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-rose-300 shrink-0" />
              <h3 className="text-xs font-semibold text-white">Temporary files</h3>
            </div>
            {storageOverview ? (
              <>
                <p className="text-lg font-semibold text-white tabular-nums">
                  {formatBytes(storageOverview.temporary.sizeBytes)}
                  <span className="ml-2 text-[10px] font-normal text-slate-400">
                    · {storageOverview.temporary.fileCount.toLocaleString()} files
                  </span>
                </p>
                <div className="space-y-1">
                  {storageOverview.temporary.roots.map((root) => (
                    <div key={root.path} className="flex items-start justify-between gap-3 text-[10px]">
                      <span className="min-w-0 break-words text-slate-300">{root.label}</span>
                      <span className="shrink-0 text-slate-400">
                        {formatBytes(root.sizeBytes)} · {root.fileCount.toLocaleString()} files
                      </span>
                    </div>
                  ))}
                  {storageOverview.temporary.roots.length === 0 && (
                    <p className="text-[10px] text-slate-400">No safe temporary folders were found.</p>
                  )}
                </div>
                {(!storageOverview.temporary.complete || storageOverview.temporary.errorCount > 0) && (
                  <p className="text-[10px] text-amber-200">
                    Estimate is partial; some files could not be scanned.
                  </p>
                )}
              </>
            ) : (
              <p className="text-[10px] text-slate-400">
                {isStorageLoading ? 'Scanning temporary folders…' : 'Scan storage to estimate reclaimable space.'}
              </p>
            )}
            <p className="text-[10px] leading-relaxed text-slate-500">
              Cleans contents of %TEMP% and Windows Temp only. AppData is never deleted. Locked files and links are skipped.
            </p>
            <button
              type="button"
              onClick={cleanTemporaryFiles}
              disabled={isCleaningTemp || isStorageLoading || !storageOverview?.temporary.roots.length}
              className="inline-flex items-center justify-center gap-2 w-full px-3 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/20 text-xs font-medium text-rose-100 hover:bg-rose-500/25 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Trash2 className={`w-3.5 h-3.5 ${isCleaningTemp ? 'animate-pulse' : ''}`} />
              {isCleaningTemp ? 'Cleaning temporary files…' : 'Clean temporary files'}
            </button>
          </div>

          <div className="rounded-xl bg-white/[0.035] border border-white/[0.06] p-3.5 sm:p-4 min-w-0 space-y-3">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-violet-300 shrink-0" />
              <h3 className="text-xs font-semibold text-white">Largest AppData folders</h3>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-500">
              Read-only size estimates for this Windows user. Deleting app data can remove settings or local files.
            </p>
            {storageOverview ? (
              <div className="space-y-3">
                {storageOverview.appData.map((area) => (
                  <div key={area.label} className="space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      {area.label}
                    </p>
                    {area.error ? (
                      <p className="text-[10px] text-amber-200 break-words">{area.error}</p>
                    ) : area.folders.length ? (
                      area.folders.slice(0, 5).map((folder) => (
                        <div key={folder.name} className="flex items-start justify-between gap-3 text-[10px]">
                          <span className="min-w-0 break-words text-slate-300">{folder.name}</span>
                          <span className="shrink-0 text-slate-400">
                            {formatBytes(folder.sizeBytes)}{folder.complete ? '' : ' approx.'}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-[10px] text-slate-500">No folders found.</p>
                    )}
                    {!area.complete && !area.error && (
                      <p className="text-[10px] text-amber-200">Scan limit reached; some sizes may be partial.</p>
                    )}
                  </div>
                ))}
                {!storageOverview.appData.length && (
                  <p className="text-[10px] text-slate-400">No AppData folders were found.</p>
                )}
              </div>
            ) : (
              <p className="text-[10px] text-slate-400">
                {isStorageLoading ? 'Scanning AppData folders…' : 'Scan storage to view the largest folders.'}
              </p>
            )}
          </div>
        </div>
      </section>

      {snapshot && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-4 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-white">Processes</h2>
                <p className="text-[10px] text-slate-400 mt-0.5">CPU is sampled between refreshes; End Task requires confirmation.</p>
              </div>
              <label className="relative block w-full sm:max-w-[220px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Filter name or PID"
                  aria-label="Filter processes by name or PID"
                  className="w-full min-w-0 pl-9 pr-3 py-2 rounded-xl bg-[var(--os-bg-input)] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-400/50"
                />
              </label>
            </div>

            {visibleProcesses.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No matching processes.</p>
            ) : (
              <>
                <div className="sm:hidden space-y-2 max-h-[560px] overflow-y-auto">
                  {visibleProcesses.map((item) => (
                    <article key={item.id} className="rounded-xl bg-white/[0.035] border border-white/[0.06] p-3 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-xs font-semibold text-white break-words">{item.name}</h3>
                          <p className="text-[10px] text-slate-400 mt-0.5">PID {item.id}</p>
                        </div>
                        <button
                          type="button"
                          disabled={!item.canEnd || endingPid === item.id}
                          title={item.endReason || 'End this process'}
                          onClick={() => endProcess(item)}
                          className="shrink-0 px-2.5 py-1.5 rounded-lg glass-pill text-[10px] font-medium text-rose-200 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {endingPid === item.id ? 'Ending…' : 'End task'}
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2 mt-3">
                        <div>
                          <p className="text-[9px] uppercase tracking-wide text-slate-500">CPU</p>
                          <p className="text-[11px] text-slate-200 tabular-nums">{percentage(item.cpuPercent)}</p>
                        </div>
                        <div>
                          <p className="text-[9px] uppercase tracking-wide text-slate-500">Memory</p>
                          <p className="text-[11px] text-slate-200 tabular-nums">{formatBytes(item.memoryBytes)}</p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="hidden sm:block max-h-[560px] overflow-y-auto">
                  <table className="w-full table-fixed text-left">
                    <thead className="sticky top-0 bg-[var(--os-surface-glass-2)]">
                      <tr className="border-b border-white/[0.08]">
                        <th className="w-[36%] py-2 pr-2">{sortButton('name', 'Process')}</th>
                        <th className="w-[14%] py-2 pr-2">{sortButton('id', 'PID')}</th>
                        <th className="w-[15%] py-2 pr-2">{sortButton('cpuPercent', 'CPU')}</th>
                        <th className="w-[17%] py-2 pr-2">{sortButton('memoryBytes', 'Memory')}</th>
                        <th className="w-[18%] py-2 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-400">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleProcesses.map((item) => (
                        <tr key={item.id} className="border-b border-white/[0.04] last:border-0">
                          <td className="py-2.5 pr-2 text-xs text-slate-200 break-words">{item.name}</td>
                          <td className="py-2.5 pr-2 text-[10px] text-slate-400 tabular-nums">{item.id}</td>
                          <td className="py-2.5 pr-2 text-[10px] text-slate-300 tabular-nums">{percentage(item.cpuPercent)}</td>
                          <td className="py-2.5 pr-2 text-[10px] text-slate-300 tabular-nums">{formatBytes(item.memoryBytes)}</td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              disabled={!item.canEnd || endingPid === item.id}
                              title={item.endReason || 'End this process'}
                              onClick={() => endProcess(item)}
                              className="px-2 py-1 rounded-lg glass-pill text-[10px] font-medium text-rose-200 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                              {endingPid === item.id ? 'Ending…' : 'End'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <div className="space-y-4 min-w-0">
            <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-cyan-300" />
                <h2 className="font-display text-sm font-semibold text-white">Disk drives</h2>
              </div>
              {snapshot.disks.length === 0 ? (
                <p className="text-xs text-slate-400">No local disk details are available.</p>
              ) : snapshot.disks.map((disk) => {
                const total = Number(disk.totalBytes) || 0;
                const free = Number(disk.freeBytes) || 0;
                const usedPercent = total ? ((total - free) / total) * 100 : 0;
                return (
                  <div key={disk.name} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-200 break-all">{disk.name}{disk.label ? ` · ${disk.label}` : ''}</span>
                      <span className="shrink-0 text-[10px] text-slate-400">{formatBytes(free)} free</span>
                    </div>
                    <ProgressBar value={usedPercent} color="bg-cyan-400" />
                    <p className="text-[10px] text-slate-500">{formatBytes(total - free)} used of {formatBytes(total)}</p>
                  </div>
                );
              })}
            </section>

            <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Network className="w-4 h-4 text-emerald-300" />
                <h2 className="font-display text-sm font-semibold text-white">Network adapters</h2>
              </div>
              {snapshot.network.length === 0 ? (
                <p className="text-xs text-slate-400">No active network adapters found.</p>
              ) : snapshot.network.map((adapter, index) => (
                <div key={`${adapter.name}-${index}`} className="rounded-xl bg-white/[0.035] px-3 py-2.5 min-w-0">
                  <p className="text-xs font-medium text-slate-200 break-words">{adapter.name || 'Network adapter'}</p>
                  <p className="mt-1 text-[10px] text-slate-400 break-words">
                    {(adapter.addresses || []).filter(Boolean).join(' · ') || 'No address'}
                  </p>
                  {adapter.gateway?.length > 0 && (
                    <p className="mt-0.5 text-[10px] text-slate-500 break-words">Gateway: {adapter.gateway.join(', ')}</p>
                  )}
                </div>
              ))}
            </section>

            <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Battery className="w-4 h-4 text-amber-300" />
                <h2 className="font-display text-sm font-semibold text-white">Battery</h2>
              </div>
              {snapshot.batteries.length === 0 ? (
                <p className="text-xs text-slate-400">No battery detected on this device.</p>
              ) : snapshot.batteries.map((battery, index) => {
                const designCapacity = Number(battery.designCapacity);
                const fullChargeCapacity = Number(battery.fullChargeCapacity);
                const healthPercent = designCapacity > 0 && fullChargeCapacity > 0
                  ? (fullChargeCapacity / designCapacity) * 100
                  : null;
                return (
                  <div key={`${battery.name}-${index}`} className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-200">
                      <span className="break-words">{battery.name || 'Battery'}</span>
                      <span className="shrink-0 tabular-nums">{percentage(Number(battery.chargePercent))} charge</span>
                    </div>
                    <ProgressBar value={Number(battery.chargePercent)} color="bg-amber-400" />
                    <div className="flex items-center justify-between gap-3 text-[10px]">
                      <span className="text-slate-400">Capacity health estimate</span>
                      <span className="shrink-0 font-medium text-emerald-200 tabular-nums">
                        {healthPercent === null ? 'Unavailable' : percentage(healthPercent)}
                      </span>
                    </div>
                    {healthPercent !== null ? (
                      <>
                        <ProgressBar value={healthPercent} color="bg-emerald-400" />
                        <p className="text-[9px] text-slate-500">
                          Full charge: {formatBatteryCapacity(fullChargeCapacity)} · Design: {formatBatteryCapacity(designCapacity)}
                        </p>
                      </>
                    ) : (
                      <p className="text-[9px] text-slate-500">
                        Full charge: {formatBatteryCapacity(fullChargeCapacity)} · Design: {formatBatteryCapacity(designCapacity)}
                      </p>
                    )}
                  </div>
                );
              })}
            </section>

            <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-violet-300" />
                  <h2 className="font-display text-sm font-semibold text-white">Startup apps</h2>
                </div>
                <span className="text-[10px] text-slate-400">{snapshot.startup.length} entries</span>
              </div>
              {snapshot.startup.length === 0 ? (
                <p className="text-xs text-slate-400">No startup entries found.</p>
              ) : (
                <details className="group">
                  <summary className="text-xs text-violet-200 hover:text-white cursor-pointer">
                    View startup entries
                  </summary>
                  <div className="mt-2 space-y-2 max-h-64 overflow-y-auto">
                    {snapshot.startup.map((entry, index) => (
                      <div key={`${entry.Name}-${index}`} className="rounded-xl bg-white/[0.035] px-3 py-2 min-w-0">
                        <p className="text-xs font-medium text-slate-200 break-words">{entry.Name || 'Startup item'}</p>
                        <p className="mt-1 text-[10px] text-slate-400 break-all">{entry.Command || entry.Location}</p>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </section>
          </div>
        </div>
      )}

      {!snapshot && !error && (
        <div className="glass-card rounded-2xl p-8 text-center text-xs text-slate-400">
          Reading Windows system information…
        </div>
      )}
    </div>
  );
}
