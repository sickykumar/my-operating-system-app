import React, { useEffect, useState } from 'react';
import { ClipboardCopy, KeyRound, Plus, Trash2 } from 'lucide-react';

export function VaultSecretsPanel() {
  const [secrets, setSecrets] = useState([]);
  const [encryptionAvailable, setEncryptionAvailable] = useState(false);
  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const loadSecrets = async () => {
    const result = await window.osApi.data.listVaultSecrets();
    setEncryptionAvailable(result.encryptionAvailable);
    setSecrets(result.secrets);
  };

  useEffect(() => {
    loadSecrets().catch((loadError) => setError(loadError.message || 'Unable to load encrypted keys.'));
  }, []);

  const saveSecret = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const next = await window.osApi.data.createVaultSecret({ title, provider, secret });
      setSecrets(next);
      setTitle('');
      setProvider('');
      setSecret('');
      setStatus('API key encrypted and saved to Windows secure storage.');
    } catch (saveError) {
      setError(saveError.message || 'Unable to save API key.');
    } finally {
      setBusy(false);
    }
  };

  const copySecret = async (id) => {
    setError('');
    setStatus('');
    try {
      await window.osApi.data.copyVaultSecret(id);
      setCopiedId(id);
      setStatus('Copied. The app will clear the clipboard after 30 seconds if it has not changed.');
      window.setTimeout(() => setCopiedId(''), 30_000);
    } catch (copyError) {
      setError(copyError.message || 'Unable to copy API key.');
    }
  };

  const deleteSecret = async (item) => {
    if (!window.confirm(`Permanently delete the encrypted key "${item.title}"?`)) return;
    setError('');
    setStatus('');
    try {
      setSecrets(await window.osApi.data.deleteVaultSecret(item.id));
      setStatus('Encrypted key deleted.');
    } catch (deleteError) {
      setError(deleteError.message || 'Unable to delete API key.');
    }
  };

  return (
    <section className="glass-card space-y-4 rounded-2xl p-4 sm:p-5" aria-label="Encrypted API keys">
      <div className="flex items-start gap-3">
        <span className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-2.5 text-emerald-200"><KeyRound className="h-5 w-5" /></span>
        <div>
          <h2 className="font-display text-sm font-semibold text-white">Encrypted API keys</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
            Keys are encrypted with Windows account protection before SQLite storage. They are never included in the dashboard or JSON exports.
          </p>
        </div>
      </div>

      {!encryptionAvailable && (
        <p role="alert" className="rounded-xl border border-rose-300/15 bg-rose-500/10 p-3 text-xs text-rose-200">
          Windows secure storage is unavailable. Adding keys is disabled; the app will not save them in plaintext.
        </p>
      )}

      <form onSubmit={saveSecret} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required placeholder="Key name (e.g. Production API)" className="min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs text-white placeholder-slate-500 outline-hidden focus:border-emerald-300/40" />
        <input value={provider} onChange={(event) => setProvider(event.target.value)} maxLength={120} placeholder="Provider (optional)" className="min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs text-white placeholder-slate-500 outline-hidden focus:border-emerald-300/40" />
        <input type="password" autoComplete="new-password" value={secret} onChange={(event) => setSecret(event.target.value)} maxLength={4096} required placeholder="Paste API key — hidden while typing" className="min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs text-white placeholder-slate-500 outline-hidden focus:border-emerald-300/40 sm:col-span-2" />
        <button type="submit" disabled={!encryptionAvailable || busy || !title.trim() || !secret} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500/15 px-3 py-2.5 text-xs font-medium text-emerald-100 hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40 sm:col-span-2">
          <Plus className="h-3.5 w-3.5" />{busy ? 'Encrypting…' : 'Encrypt & Save Key'}
        </button>
      </form>

      {secrets.length > 0 && (
        <div className="space-y-2 border-t border-white/[0.08] pt-3">
          {secrets.map((item) => (
            <div key={item.id} className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-white/[0.035] p-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-100">{item.title}</p>
                <p className="mt-0.5 truncate text-[10px] text-slate-500">{item.provider || 'API key'} · ••••••••</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={() => copySecret(item.id)} className="inline-flex items-center gap-1 rounded-lg bg-blue-500/10 px-2.5 py-2 text-[10px] text-blue-200 hover:bg-blue-500/20">
                  <ClipboardCopy className="h-3 w-3" />{copiedId === item.id ? 'Copied' : 'Copy'}
                </button>
                <button type="button" onClick={() => deleteSecret(item)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-200" aria-label={`Delete ${item.title}`}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {status && <p role="status" className="text-[11px] text-emerald-200">{status}</p>}
      {error && <p role="alert" className="text-[11px] text-rose-200">{error}</p>}
    </section>
  );
}
