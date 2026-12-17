import React, { useState } from 'react';
import { ShieldCheck, Fingerprint, Lock, KeyRound } from 'lucide-react';

export function VaultLockGate({ securityStatus, onUnlocked, onPinCreated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pin, setPin] = useState('');
  const [newPin, setNewPin] = useState('');

  const handleWindowsHello = async () => {
    if (!window.osApi?.vaultSecurity?.unlockWindowsHello) {
      setError('Vault security bridge is not loaded. Please restart the Electron app.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await window.osApi.vaultSecurity.unlockWindowsHello();
      if (res?.verified) {
        onUnlocked();
        return;
      }
      if (res?.fallbackRequired) {
        setError('Windows Hello is not configured on this device. Use or set a Vault PIN below.');
      } else if (res?.status === 'Canceled') {
        setError('Windows Hello verification was canceled.');
      } else {
        setError(`Verification unsuccessful (${res?.status || 'Failed'}).`);
      }
    } catch (err) {
      setError(err?.message || 'Unable to verify with Windows Hello.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPin = async (e) => {
    e.preventDefault();
    if (pin.trim().length < 4) {
      setError('Enter your 4+ character Vault PIN.');
      return;
    }
    if (!window.osApi?.vaultSecurity?.verifyPin) {
      setError('Vault security bridge is not loaded. Please restart the Electron app.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await window.osApi.vaultSecurity.verifyPin(pin.trim());
      if (res?.verified) {
        onUnlocked();
      } else {
        setError('Incorrect Vault PIN.');
      }
    } catch (err) {
      setError(err?.message || 'PIN verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePin = async (e) => {
    e.preventDefault();
    if (newPin.trim().length < 4) {
      setError('Vault PIN must be at least 4 characters.');
      return;
    }
    if (!window.osApi?.vaultSecurity?.setPin) {
      setError('Vault security bridge is not loaded. Please restart the Electron app.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const next = await window.osApi.vaultSecurity.setPin(newPin.trim());
      onPinCreated?.(next);
      onUnlocked();
    } catch (err) {
      setError(err?.message || 'Unable to save Vault PIN.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[420px] flex items-center justify-center p-4">
      <div className="glass-card rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-5 border border-cyan-400/20">
        <div className="w-16 h-16 rounded-2xl mx-auto bg-gradient-to-br from-cyan-500/25 to-blue-600/25 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shadow-lg shadow-cyan-500/20">
          <Lock className="w-8 h-8" />
        </div>

        <div>
          <h2 className="font-display text-xl font-bold text-white">Personal Vault Locked</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1.5">
            Verify your identity with Windows Hello to access encrypted secrets, code archives, and saved files.
          </p>
        </div>

        {securityStatus.windowsHelloAvailable && (
          <button
            type="button"
            disabled={busy}
            onClick={handleWindowsHello}
            className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-sm font-semibold text-white shadow-lg shadow-cyan-500/25 disabled:opacity-50 cursor-pointer"
          >
            <Fingerprint className="w-5 h-5" />
            <span>{busy ? 'Waiting for Windows Hello...' : 'Unlock with Windows Hello'}</span>
          </button>
        )}

        {securityStatus.hasPin ? (
          <form onSubmit={handleVerifyPin} className="space-y-2.5 pt-2 border-t border-white/[0.08]">
            <label className="block text-[11px] text-slate-400 text-left">
              Or unlock with Vault PIN
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Enter Vault PIN"
                className="flex-1 rounded-xl bg-white/[0.05] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400/50"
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
        ) : !securityStatus.windowsHelloAvailable ? (
          <form onSubmit={handleCreatePin} className="space-y-2.5 pt-2 border-t border-white/[0.08]">
            <label className="flex items-center gap-1.5 text-[11px] text-slate-300 text-left">
              <KeyRound className="w-3.5 h-3.5 text-cyan-300" />
              <span>Windows Hello unavailable — set a Vault PIN (4+ chars)</span>
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="Create Vault PIN"
                className="flex-1 rounded-xl bg-white/[0.05] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400/50"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
              >
                Set &amp; Unlock
              </button>
            </div>
          </form>
        ) : null}

        {error && (
          <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/20 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Protected locally by Windows Hello &amp; SafeStorage</span>
        </p>
      </div>
    </div>
  );
}
