import React, { useState } from 'react';
import { Lock, Fingerprint, ShieldCheck } from 'lucide-react';

export function AppLockScreen({ status, onUnlocked }) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleHello = async () => {
    if (!window.osApi?.appLock?.unlockWindowsHello) {
      onUnlocked();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await window.osApi.appLock.unlockWindowsHello();
      if (res?.verified) {
        onUnlocked();
      } else {
        setError(res?.status === 'Canceled' ? 'Windows Hello canceled.' : 'Verification failed.');
      }
    } catch (err) {
      setError(err?.message || 'Unable to verify Windows Hello.');
    } finally {
      setBusy(false);
    }
  };

  const handlePin = async (e) => {
    e.preventDefault();
    if (!pin.trim()) return;
    setBusy(true);
    setError('');
    try {
      const res = await window.osApi.appLock.verifyPin(pin.trim());
      if (res?.verified) {
        onUnlocked();
      } else {
        setError('Incorrect App Lock PIN.');
      }
    } catch (err) {
      setError(err?.message || 'PIN check failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundColor: 'var(--os-bg-void)',
        backgroundImage: 'var(--os-bg-gradient)',
      }}
    >
      <div className="glass-card rounded-3xl p-6 sm:p-8 max-w-sm w-full text-center space-y-5 border border-cyan-400/25">
        <div className="w-16 h-16 rounded-2xl mx-auto bg-gradient-to-br from-blue-500/25 to-cyan-500/25 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shadow-lg shadow-cyan-500/20">
          <Lock className="w-8 h-8" />
        </div>

        <div>
          <h1 className="font-display text-xl font-bold text-white">Operating System Locked</h1>
          <p className="text-xs text-slate-400 mt-1">
            Verify with Windows Hello or your App Lock PIN to continue.
          </p>
        </div>

        {status.windowsHelloAvailable && (
          <button
            type="button"
            disabled={busy}
            onClick={handleHello}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-sm font-semibold text-white hover:brightness-110 cursor-pointer"
          >
            <Fingerprint className="w-5 h-5" />
            <span>{busy ? 'Verifying...' : 'Unlock with Windows Hello'}</span>
          </button>
        )}

        {status.hasPin && (
          <form onSubmit={handlePin} className="space-y-2.5 pt-2 border-t border-white/[0.08]">
            <div className="flex gap-2">
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Enter App Lock PIN"
                className="flex-1 rounded-xl bg-white/[0.06] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400/50"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl glass-pill text-xs font-semibold text-cyan-200 hover:text-white cursor-pointer"
              >
                Unlock
              </button>
            </div>
          </form>
        )}

        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}

        <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Local App Lock Active</span>
        </p>
      </div>
    </div>
  );
}
