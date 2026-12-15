import React, { useCallback, useEffect, useState } from 'react';
import { Cpu, Database, HardDrive, Monitor, RefreshCw } from 'lucide-react';

function displayValue(value) {
  return value === null || value === undefined || value === '' ? 'Not reported' : String(value);
}

function displayDate(value) {
  if (!value) return 'Not reported';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
}

function formatBytes(value) {
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes < 0) return 'Not reported';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let amount = bytes / 1024;
  let unitIndex = 0;
  while (amount >= 1024 && unitIndex < units.length - 1) {
    amount /= 1024;
    unitIndex += 1;
  }
  return `${amount.toFixed(1)} ${units[unitIndex]}`;
}

function asArray(value) {
  if (value === null || value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function FirmwareField({ label, value }) {
  return (
    <div className="min-w-0 border-l-2 border-(--os-accent-1)/60 pl-3 py-1">
      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">{label}</p>
      <p className="mt-1 text-xs sm:text-sm font-medium text-white wrap-break-word">{displayValue(value)}</p>
    </div>
  );
}

function FirmwarePanel({ title, icon: Icon, children }) {
  return (
    <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-4 min-w-0">
      <div className="flex items-center gap-2 border-b border-(--os-border-subtle) pb-3">
        <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--os-accent-3)' }} />
        <h2 className="font-display text-xs font-semibold uppercase tracking-[0.12em] text-white">{title}</h2>
      </div>
      {children}
    </section>
  );
}

export function BiosInfoView() {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const processors = asArray(info?.processors);
  const memoryModules = asArray(info?.memory?.modules);
  const graphics = asArray(info?.graphics);
  const storage = asArray(info?.storage);

  const loadInfo = useCallback(async (forceRefresh = false) => {
    const api = window.osApi?.bios;
    if (!api?.getInfo) {
      setError('BIOS and firmware information is available in the Windows desktop app.');
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      setInfo(await (forceRefresh ? api.refreshInfo() : api.getInfo()));
    } catch (loadError) {
      setError(loadError.message || 'Unable to read BIOS and firmware information.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInfo();
  }, [loadInfo]);

  return (
    <div className="pb-20 md:pb-6 space-y-4 sm:space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 shrink-0" style={{ color: 'var(--os-accent-3)' }} />
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">
              Operating System · BIOS Console 5.0
            </p>
          </div>
          <h1 className="mt-1 font-display text-xl sm:text-2xl font-bold text-white">BIOS & Firmware</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Read-only BIOS, operating system, processor, memory, graphics, and storage information.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadInfo(true)}
          disabled={isLoading}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl glass-pill text-xs font-medium text-slate-200 hover:text-white disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh firmware data
        </button>
      </header>

      <div className="glass-card rounded-2xl border border-(--os-border-glow) p-3.5 sm:p-4 flex items-start gap-3 min-w-0">
        <span className="mt-0.5 w-2 h-2 rounded-full bg-(--os-accent-3) shadow-[0_0_12px_var(--os-accent-3)] shrink-0" />
        <p className="text-[10px] sm:text-xs leading-relaxed text-slate-300">
          BIOS Console 5.0 reads Windows-reported hardware and operating system details. It does not change firmware settings or boot configuration.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 wrap-break-word">
          {error}
        </div>
      )}

      {!info && !error && (
        <div className="glass-card rounded-2xl p-8 text-center text-xs text-slate-400">
          Reading firmware information…
        </div>
      )}

      {info && (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <FirmwarePanel title="BIOS firmware" icon={Cpu}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FirmwareField label="Manufacturer" value={info.bios.manufacturer} />
                <FirmwareField label="Firmware version" value={info.bios.version} />
                <FirmwareField label="Release date" value={displayDate(info.bios.releaseDate)} />
                <FirmwareField label="SMBIOS specification" value={info.bios.smbiosVersion} />
              </div>
            </FirmwarePanel>

            <FirmwarePanel title="System and motherboard" icon={Cpu}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FirmwareField label="System manufacturer" value={info.system.manufacturer} />
                <FirmwareField label="System model" value={info.system.model} />
                <FirmwareField label="System type" value={info.system.systemType} />
                <FirmwareField label="Board manufacturer" value={info.board.manufacturer} />
                <FirmwareField label="Board product / revision" value={[info.board.product, info.board.version].filter(Boolean).join(' · ')} />
              </div>
            </FirmwarePanel>

            <FirmwarePanel title="Operating system" icon={Monitor}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FirmwareField label="Windows edition" value={info.os.name} />
                <FirmwareField label="Version" value={info.os.version} />
                <FirmwareField label="Build" value={info.os.build} />
                <FirmwareField label="Architecture" value={info.os.architecture} />
                <FirmwareField label="Installed" value={displayDate(info.os.installDate)} />
                <FirmwareField label="Last boot" value={displayDate(info.os.lastBootUpTime)} />
              </div>
            </FirmwarePanel>

            <FirmwarePanel title="Processor" icon={Cpu}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FirmwareField label="Model" value={processors.map((processor) => processor.name).filter(Boolean).join(' · ')} />
                <FirmwareField label="Manufacturer" value={processors.map((processor) => processor.manufacturer).filter(Boolean).join(' · ')} />
                <FirmwareField label="Physical cores" value={processors.reduce((sum, processor) => sum + (Number(processor.cores) || 0), 0)} />
                <FirmwareField label="Logical processors" value={processors.reduce((sum, processor) => sum + (Number(processor.logicalProcessors) || 0), 0)} />
                <FirmwareField label="Maximum clock" value={processors.length ? `${Math.max(...processors.map((processor) => Number(processor.maxClockMHz) || 0))} MHz` : null} />
              </div>
            </FirmwarePanel>

            <FirmwarePanel title="Memory" icon={Database}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FirmwareField label="Installed RAM" value={formatBytes(info.memory.installedBytes)} />
                <FirmwareField label="Usable RAM" value={formatBytes(info.memory.usableBytes)} />
                <FirmwareField label="Available RAM" value={formatBytes(info.memory.freeBytes)} />
                <FirmwareField label="Memory modules" value={memoryModules.length} />
                <FirmwareField
                  label="Module speeds"
                  value={[...new Set(memoryModules.map((module) => Number(module.speedMHz)).filter(Boolean))].map((speed) => `${speed} MHz`).join(' · ')}
                />
              </div>
            </FirmwarePanel>

            <FirmwarePanel title="Graphics adapters" icon={Monitor}>
              {graphics.length ? (
                <div className="space-y-3">
                  {graphics.map((adapter, index) => (
                    <div key={`${adapter.name}-${index}`} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FirmwareField label={`Adapter ${index + 1}`} value={adapter.name} />
                      <FirmwareField label="Video processor" value={adapter.videoProcessor} />
                      <FirmwareField label="Driver version" value={adapter.driverVersion} />
                    </div>
                  ))}
                </div>
              ) : (
                <FirmwareField label="Adapters" value="Not reported" />
              )}
            </FirmwarePanel>

            <FirmwarePanel title="Physical storage" icon={HardDrive}>
              {storage.length ? (
                <div className="space-y-3">
                  {storage.map((device, index) => (
                    <div key={`${device.model}-${index}`} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FirmwareField label={`Drive ${index + 1}`} value={device.model} />
                      <FirmwareField label="Capacity" value={formatBytes(device.sizeBytes)} />
                      <FirmwareField label="Interface" value={device.interfaceType} />
                      <FirmwareField label="Status" value={device.status} />
                    </div>
                  ))}
                </div>
              ) : (
                <FirmwareField label="Drives" value="Not reported" />
              )}
            </FirmwarePanel>
          </div>

          <p className="text-right font-mono text-[9px] text-slate-500">
            READ ONLY · LAST SCAN {new Date(info.capturedAt).toLocaleTimeString()}
          </p>
        </>
      )}
    </div>
  );
}
