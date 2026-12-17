import React, { useMemo, useState } from 'react';
import { CopyCheck, FolderOpen, Trash2, FileEdit, CheckSquare, Sparkles } from 'lucide-react';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let val = bytes / 1024;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(1)} ${units[idx]}`;
}

export function FileToolsView() {
  const [tab, setTab] = useState('duplicates'); // 'duplicates' | 'renamer'

  // Duplicate Finder State
  const [dupFolder, setDupFolder] = useState('');
  const [dupScanning, setDupScanning] = useState(false);
  const [dupResult, setDupResult] = useState(null);
  const [selectedPaths, setSelectedPaths] = useState(new Set());
  const [dupStatus, setDupStatus] = useState('');

  // Bulk Renamer State
  const [renameFolder, setRenameFolder] = useState('');
  const [renameFiles, setRenameFiles] = useState([]);
  const [prefix, setPrefix] = useState('File_');
  const [startNum, setStartNum] = useState(1);
  const [padding, setPadding] = useState(3);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [renameMode, setRenameMode] = useState('sequence'); // 'sequence' | 'replace'
  const [renameStatus, setRenameStatus] = useState('');

  const scanDuplicates = async () => {
    const folder = await window.osApi?.fileTools?.pickFolder?.();
    if (!folder) return;
    setDupFolder(folder);
    setDupScanning(true);
    setDupStatus('Scanning files with SHA-256...');
    setSelectedPaths(new Set());
    try {
      const res = await window.osApi.fileTools.findDuplicates(folder);
      setDupResult(res);
      setDupStatus(`Scanned ${res.scannedCount} files · Found ${res.groupCount} duplicate group(s).`);
    } catch (err) {
      setDupStatus(`Scan failed: ${err?.message || 'Unknown error'}`);
    } finally {
      setDupScanning(false);
    }
  };

  const autoSelectDuplicates = () => {
    if (!dupResult?.groups) return;
    const next = new Set();
    for (const g of dupResult.groups) {
      // Keep the oldest copy (index 0), mark all extra copies for Recycle Bin
      g.files.slice(1).forEach((f) => next.add(f.path));
    }
    setSelectedPaths(next);
  };

  const togglePath = (p) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  };

  const trashSelected = async () => {
    const list = Array.from(selectedPaths);
    if (list.length === 0) return;
    if (!window.confirm(`Move ${list.length} duplicate file(s) to Windows Recycle Bin?`)) return;
    const res = await window.osApi.fileTools.trashFiles(list);
    setDupStatus(`Moved ${res.deleted} file(s) to Recycle Bin. Re-scanning...`);
    setSelectedPaths(new Set());
    if (dupFolder) {
      const refreshed = await window.osApi.fileTools.findDuplicates(dupFolder);
      setDupResult(refreshed);
    }
  };

  const pickRenameFolder = async () => {
    const folder = await window.osApi?.fileTools?.pickFolder?.();
    if (!folder) return;
    setRenameFolder(folder);
    const files = (await window.osApi.fileTools.listForRename(folder)) || [];
    setRenameFiles(files);
    setRenameStatus(`Loaded ${files.length} file(s) from folder.`);
  };

  const previewOps = useMemo(() => {
    return renameFiles.map((file, idx) => {
      let toName = file.name;
      if (renameMode === 'sequence') {
        const num = String(Number(startNum || 1) + idx).padStart(Math.max(1, Number(padding || 1)), '0');
        toName = `${prefix}${num}${file.ext}`;
      } else if (findText) {
        toName = file.name.split(findText).join(replaceText);
      }
      return { from: file.path, oldName: file.name, toName };
    });
  }, [renameFiles, renameMode, prefix, startNum, padding, findText, replaceText]);

  const handleApplyRename = async () => {
    if (previewOps.length === 0) return;
    if (!window.confirm(`Rename ${previewOps.length} file(s) in ${renameFolder}?`)) return;
    const res = await window.osApi.fileTools.applyRename(previewOps);
    setRenameStatus(
      `Renamed ${res.renamed} file(s)${res.errors?.length ? ` (${res.errors.length} skipped)` : ''}.`
    );
    const refreshed = (await window.osApi.fileTools.listForRename(renameFolder)) || [];
    setRenameFiles(refreshed);
  };

  return (
    <div className="pb-20 md:pb-6 space-y-4">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
          <CopyCheck className="w-6 h-6 text-emerald-400" />
          <span>File Tools: Duplicate Finder &amp; Bulk Renamer</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          Find exact SHA-256 duplicate files to free disk space, or batch-rename hundreds of files in one click.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('duplicates')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'duplicates' ? 'bg-emerald-600/80 text-white' : 'glass-pill text-slate-300'
          }`}
        >
          <CopyCheck className="w-3.5 h-3.5" />
          <span>Duplicate Finder</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('renamer')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'renamer' ? 'bg-cyan-600/80 text-white' : 'glass-pill text-slate-300'
          }`}
        >
          <FileEdit className="w-3.5 h-3.5" />
          <span>Bulk Renamer</span>
        </button>
      </div>

      {tab === 'duplicates' ? (
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={dupScanning}
              onClick={scanDuplicates}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-xs font-semibold text-white cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              <span>{dupScanning ? 'Scanning...' : 'Select Folder to Scan'}</span>
            </button>

            {dupResult?.groupCount > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={autoSelectDuplicates}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs text-cyan-200 hover:text-white cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Auto-Select Extra Copies</span>
                </button>
                {selectedPaths.size > 0 && (
                  <button
                    type="button"
                    onClick={trashSelected}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600/85 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Move {selectedPaths.size} to Recycle Bin</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {dupStatus && <p className="text-xs text-cyan-200">{dupStatus}</p>}

          {dupResult && dupResult.groups.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs text-amber-300">
                Wasted Space: <strong>{formatBytes(dupResult.wastedBytes)}</strong> across {dupResult.groupCount} group(s)
              </p>
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {dupResult.groups.map((group) => (
                  <div key={group.id} className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-300">
                      {group.files.length} identical files · {formatBytes(group.size)} each
                    </p>
                    {group.files.map((file, idx) => (
                      <label key={file.path} className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedPaths.has(file.path)}
                          onChange={() => togglePath(file.path)}
                          className="accent-rose-500"
                        />
                        <span className="truncate flex-1">{file.path}</span>
                        {idx === 0 && (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-[10px] text-emerald-300">Oldest</span>
                        )}
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={pickRenameFolder}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-xs font-semibold text-white cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Select Folder</span>
            </button>

            {renameFiles.length > 0 && (
              <button
                type="button"
                onClick={handleApplyRename}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Apply Rename ({renameFiles.length})</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={renameMode}
              onChange={(e) => setRenameMode(e.target.value)}
              className="rounded-xl bg-[#0d1428] border border-white/10 px-3 py-2 text-xs text-white"
            >
              <option value="sequence">Numbered Sequence (Prefix_001)</option>
              <option value="replace">Find &amp; Replace Text</option>
            </select>

            {renameMode === 'sequence' ? (
              <>
                <input
                  type="text"
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  placeholder="Prefix (e.g. Photo_)"
                  className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="number"
                  min={0}
                  value={startNum}
                  onChange={(e) => setStartNum(e.target.value)}
                  placeholder="Start #"
                  className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={padding}
                  onChange={(e) => setPadding(e.target.value)}
                  placeholder="Zero padding (3)"
                  className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
                />
              </>
            ) : (
              <>
                <input
                  type="text"
                  value={findText}
                  onChange={(e) => setFindText(e.target.value)}
                  placeholder="Find text..."
                  className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={replaceText}
                  onChange={(e) => setReplaceText(e.target.value)}
                  placeholder="Replace with..."
                  className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white sm:col-span-2"
                />
              </>
            )}
          </div>

          {renameStatus && <p className="text-xs text-cyan-200">{renameStatus}</p>}

          {previewOps.length > 0 && (
            <div className="max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
              {previewOps.slice(0, 100).map((op) => (
                <div key={op.from} className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-xs">
                  <span className="text-slate-400 truncate">{op.oldName}</span>
                  <span className="text-emerald-300 font-medium truncate">→ {op.toName}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
