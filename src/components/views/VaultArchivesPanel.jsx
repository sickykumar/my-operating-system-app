import React, { useEffect, useState } from 'react';
import {
  Archive,
  FolderUp,
  Files,
  Shield,
  Download,
  FolderOpen,
  Trash2,
  CheckCircle2,
  FileArchive,
} from 'lucide-react';

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let val = bytes / 1024;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i += 1;
  }
  return `${val.toFixed(1)} ${units[i]}`;
}

export function VaultArchivesPanel() {
  const [archives, setArchives] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState('');
  const [format, setFormat] = useState('zip');
  const [excludeNodeModules, setExcludeNodeModules] = useState(true);
  const [respectGitignore, setRespectGitignore] = useState(true);
  const [pendingPaths, setPendingPaths] = useState([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadArchives = async () => {
    try {
      const list = (await window.osApi?.vaultArchives?.list?.()) || [];
      setArchives(list);
    } catch {
      // Ignore initial load error
    }
  };

  useEffect(() => {
    loadArchives();
  }, []);

  const stageSources = (paths) => {
    if (!paths?.length) return;
    setPendingPaths(paths);
    if (!title.trim()) {
      const first = paths[0].split(/[\\/]/).filter(Boolean).pop() || 'Project Archive';
      setTitle(first);
    }
    setErrorMsg('');
    setStatus(`${paths.length} source item(s) selected. Choose format and click Save Archive.`);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    const paths = window.osApi?.system?.getDroppedPaths?.(e.dataTransfer?.files) || [];
    if (paths.length === 0) {
      setErrorMsg('Could not read dropped file/folder paths. Try using Select Folder or Select Files.');
      return;
    }
    stageSources(paths);
  };

  const handlePickFolder = async () => {
    const paths = (await window.osApi?.vaultArchives?.pickFolder?.()) || [];
    if (paths.length) stageSources(paths);
  };

  const handlePickFiles = async () => {
    const paths = (await window.osApi?.vaultArchives?.pickFiles?.()) || [];
    if (paths.length) stageSources(paths);
  };

  const handleCreateArchive = async () => {
    if (pendingPaths.length === 0) {
      setErrorMsg('Drop a project folder/files or select them first.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setStatus('Packing & compressing code files...');
    try {
      const list = await window.osApi.vaultArchives.create({
        title: title.trim() || 'Project Archive',
        sourcePaths: pendingPaths,
        format,
        respectGitignore,
        excludeNodeModules,
      });
      setArchives(list);
      setPendingPaths([]);
      setTitle('');
      setStatus('Project archive saved securely in Vault!');
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to create archive.');
      setStatus('');
    } finally {
      setBusy(false);
    }
  };

  const handleExtract = async (item) => {
    setErrorMsg('');
    try {
      const res = await window.osApi.vaultArchives.extract(item.id);
      if (!res?.canceled) {
        setStatus(`Extracted "${item.title}" to ${res.destDir}`);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to extract archive.');
    }
  };

  const handleExport = async (item) => {
    setErrorMsg('');
    try {
      const res = await window.osApi.vaultArchives.exportCopy(item.id);
      if (!res?.canceled) {
        setStatus(`Exported archive to ${res.filePath}`);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to export archive.');
    }
  };

  const handleDelete = async (id) => {
    setErrorMsg('');
    const list = await window.osApi.vaultArchives.delete(id);
    setArchives(list);
    setStatus('Archive removed.');
  };

  return (
    <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center text-cyan-300">
            <FileArchive className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-base font-semibold text-white">
              Project Code Archive Vault
            </h2>
            <p className="text-xs text-slate-400">
              Drag &amp; drop any project folder or files to save as ZIP, TAR.GZ, or Encrypted (.osvault).
            </p>
          </div>
        </div>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-5 text-center transition-all ${
          dragging
            ? 'border-cyan-400 bg-cyan-500/15'
            : 'border-white/15 bg-white/[0.025] hover:border-cyan-400/40'
        }`}
      >
        <FolderUp className="w-7 h-7 text-cyan-300 mx-auto mb-2" />
        <p className="text-xs sm:text-sm font-medium text-white">
          Drop project folders or code files here
        </p>
        <p className="text-[11px] text-slate-400 mt-1">
          Automatically skips <code className="text-cyan-200">node_modules</code>, <code className="text-cyan-200">.git</code>, and <code className="text-cyan-200">.gitignore</code> rules
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
          <button
            type="button"
            onClick={handlePickFolder}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-medium text-cyan-200 hover:text-white cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Select Folder</span>
          </button>
          <button
            type="button"
            onClick={handlePickFiles}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-medium text-indigo-200 hover:text-white cursor-pointer"
          >
            <Files className="w-3.5 h-3.5" />
            <span>Select Files</span>
          </button>
        </div>
      </div>

      {/* Archive Options */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Archive name (e.g. my-react-app)"
          className="sm:col-span-5 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/50"
        />

        <select
          value={format}
          onChange={(e) => setFormat(e.target.value)}
          className="sm:col-span-4 rounded-xl bg-[#0d1428] border border-white/10 px-3 py-2 text-xs text-cyan-200 focus:outline-none focus:border-cyan-400/50 cursor-pointer"
        >
          <option value="zip">ZIP Archive (.zip)</option>
          <option value="tgz">Compressed Tarball (.tar.gz)</option>
          <option value="osvault">Encrypted Vault (.osvault)</option>
        </select>

        <button
          type="button"
          disabled={busy || pendingPaths.length === 0}
          onClick={handleCreateArchive}
          className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-xs font-semibold text-white disabled:opacity-45 hover:brightness-110 cursor-pointer"
        >
          <Archive className="w-3.5 h-3.5" />
          <span>{busy ? 'Saving...' : 'Save Archive'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={excludeNodeModules}
            onChange={(e) => setExcludeNodeModules(e.target.checked)}
            className="accent-cyan-500"
          />
          <span>Exclude node_modules &amp; .git</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={respectGitignore}
            onChange={(e) => setRespectGitignore(e.target.checked)}
            className="accent-cyan-500"
          />
          <span>Respect .gitignore rules</span>
        </label>
      </div>

      {status && (
        <p className="text-xs text-emerald-300 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </p>
      )}
      {errorMsg && (
        <p role="alert" className="text-xs text-rose-300">
          {errorMsg}
        </p>
      )}

      {/* Saved Archives List */}
      {archives.length > 0 && (
        <div className="pt-2 border-t border-white/[0.08] space-y-2">
          <h3 className="text-xs font-semibold text-slate-300">Saved Project Archives</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {archives.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                      {item.encrypted && <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      <span className="truncate">{item.title}</span>
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {item.format.toUpperCase()} · {item.file_count} files · {formatBytes(item.size_bytes)}
                      {item.skipped_count > 0 ? ` · ${item.skipped_count} ignored` : ''}
                    </p>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0">
                    {new Date(item.created_at).toLocaleDateString()}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleExtract(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-pill text-[11px] text-cyan-200 hover:text-white cursor-pointer"
                  >
                    <FolderOpen className="w-3 h-3" />
                    <span>Extract</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-pill text-[11px] text-indigo-200 hover:text-white cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Export</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-pill text-[11px] text-rose-300 hover:text-rose-200 cursor-pointer ml-auto"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
