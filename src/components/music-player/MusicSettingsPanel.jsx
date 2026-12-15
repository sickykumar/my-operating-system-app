import React from 'react';
import { Music, FolderOpen, Plus, Trash2, Play, Repeat, Shuffle, Sliders } from 'lucide-react';
import { useMusicStore, EQ_PRESETS } from './useMusicStore';

export function MusicSettingsPanel() {
  const tracks = useMusicStore((s) => s.tracks);
  const currentIndex = useMusicStore((s) => s.currentIndex);
  const isPlaying = useMusicStore((s) => s.isPlaying);
  const loop = useMusicStore((s) => s.loop);
  const shuffle = useMusicStore((s) => s.shuffle);
  const eqPreset = useMusicStore((s) => s.eqPreset);
  const setEqPreset = useMusicStore((s) => s.setEqPreset);

  const pickLocalFiles = useMusicStore((s) => s.pickLocalFiles);
  const pickLocalFolder = useMusicStore((s) => s.pickLocalFolder);
  const playIndex = useMusicStore((s) => s.playIndex);
  const removeTrack = useMusicStore((s) => s.removeTrack);
  const clearTracks = useMusicStore((s) => s.clearTracks);
  const toggleLoop = useMusicStore((s) => s.toggleLoop);
  const toggleShuffle = useMusicStore((s) => s.toggleShuffle);

  return (
    <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4 md:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/20 flex items-center justify-center text-cyan-300 shadow-[0_0_16px_rgba(6,182,212,0.35)]">
            <Music className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              Local Relaxing Music Player
            </h3>
            <p className="text-xs text-slate-400">
              100% offline local audio library (.mp3, .wav, .ogg, .flac, .m4a)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={pickLocalFiles}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-pill text-xs font-medium text-cyan-200 hover:text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Files</span>
          </button>
          <button
            type="button"
            onClick={pickLocalFolder}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-pill text-xs font-medium text-blue-200 hover:text-white cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Add Folder</span>
          </button>
          <button
            type="button"
            onClick={toggleLoop}
            className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer ${
              loop ? 'bg-blue-600 text-white' : 'glass-pill text-slate-300'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>Loop</span>
          </button>
          <button
            type="button"
            onClick={toggleShuffle}
            className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer ${
              shuffle ? 'bg-violet-600 text-white' : 'glass-pill text-slate-300'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Shuffle</span>
          </button>
          {tracks.length > 0 && (
            <button
              type="button"
              onClick={clearTracks}
              className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-xs font-medium text-rose-200 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Sound Quality / EQ Profiles */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-300 mr-1">
          <Sliders className="w-3 h-3 text-cyan-300" />
          Sound Profile:
        </span>
        {Object.entries(EQ_PRESETS).map(([id, preset]) => (
          <button
            key={id}
            type="button"
            onClick={() => setEqPreset(id)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
              eqPreset === id ? 'bg-cyan-500 text-slate-950 font-semibold' : 'bg-white/[0.06] text-slate-300 hover:text-white'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {tracks.length === 0 ? (
        <div className="py-5 px-4 text-center rounded-xl bg-white/[0.03] text-xs text-slate-400">
          No local tracks added yet. Click &ldquo;Add Files&rdquo; or &ldquo;Add Folder&rdquo; to load your relaxing music.
        </div>
      ) : (
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {tracks.map((track, idx) => {
            const active = idx === currentIndex;
            return (
              <div
                key={track.path}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl transition-colors ${
                  active ? 'bg-blue-600/25 ring-1 ring-blue-400/40' : 'bg-white/[0.03] hover:bg-white/[0.06]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => playIndex(idx)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <Play className={`w-3.5 h-3.5 shrink-0 ${active && isPlaying ? 'text-cyan-300' : 'text-slate-400'}`} />
                  <span className="text-xs font-medium text-white truncate">{track.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeTrack(track.path)}
                  className="p-1 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                  aria-label="Remove track"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
