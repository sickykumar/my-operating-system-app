import React, { useMemo, useState } from 'react';
import { FolderLock, Plus, ExternalLink, FileText, Trash2, Search } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { VaultSecretsPanel } from './VaultSecretsPanel';

export function VaultView() {
  const vaultItems = useAppStore((s) => s.dashboard.vaultItems);
  const openQuickModal = useAppStore((s) => s.openQuickModal);
  const openVaultItem = useAppStore((s) => s.openVaultItem);
  const deleteVaultItem = useAppStore((s) => s.deleteVaultItem);

  const [query, setQuery] = useState('');
  const [openError, setOpenError] = useState('');

  const openItem = async (item) => {
    setOpenError('');
    try {
      await openVaultItem(item.id);
    } catch (error) {
      setOpenError(error.message || `Unable to open ${item.title}.`);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return vaultItems;
    return vaultItems.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        (v.category || '').toLowerCase().includes(q) ||
        (v.url_or_path || '').toLowerCase().includes(q)
    );
  }, [vaultItems, query]);

  return (
    <div className="pb-20 md:pb-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">Personal Vault</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Save important documents, local files, website links, and categorized resources.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openQuickModal('vault')}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Resource</span>
        </button>
      </div>

      <VaultSecretsPanel />

      <div className="rounded-xl border border-cyan-300/10 bg-cyan-400/[0.035] px-3 py-2.5 text-[11px] leading-relaxed text-cyan-100/80">
        Website suggestions are based only on links you open from this Vault. The app does not read Chrome history.
      </div>
      {openError && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{openError}</p>}

      <div className="relative w-full">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search saved links & documents..."
          className="w-full pl-9 pr-4 py-2.5 sm:py-3 rounded-2xl glass-pill text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-hidden focus:border-blue-400/50"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-8 text-center flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center text-cyan-300 mb-3">
            <FolderLock className="w-6 h-6" />
          </div>
          <h2 className="font-display text-base font-semibold text-white">Vault is empty</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-sm">
            Store essential links, local document paths, and categorized references.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <div key={item.id} className="glass-card rounded-2xl p-5 sm:p-6 min-h-[170px] flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-400/20">
                    {item.category || 'Resource'}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteVaultItem(item.id)}
                    className="p-1 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                    aria-label="Delete vault item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <h3 className="font-display text-sm font-semibold text-white mt-2">{item.title}</h3>
                {item.description ? (
                  <p className="text-xs text-slate-400 mt-1">{item.description}</p>
                ) : null}
              </div>

              {item.url_or_path ? (
                <button
                  type="button"
                  onClick={() => openItem(item)}
                  className="flex items-center gap-1.5 text-xs text-blue-300 hover:text-blue-200 truncate text-left cursor-pointer"
                >
                  {/^https?:\/\//i.test(item.url_or_path) ? (
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{/^https?:\/\//i.test(item.url_or_path) ? 'Open in Chrome · ' : 'Open file · '}{item.url_or_path}</span>
                </button>
              ) : null}
              {Number(item.launch_count) > 0 && (
                <p className="text-[10px] text-slate-500">
                  Opened {item.launch_count} {item.launch_count === 1 ? 'time' : 'times'}
                  {item.last_opened_at ? ` · Last used ${new Date(item.last_opened_at).toLocaleString()}` : ''}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
