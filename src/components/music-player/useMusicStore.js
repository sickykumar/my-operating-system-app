import { create } from 'zustand';

const STORAGE_KEY = 'os-local-music-prefs';

export const EQ_PRESETS = {
  warm: { label: 'Warm Relax', low: 3.5, mid: -1.5, high: -1.0 },
  clear: { label: 'Studio Clear', low: 1.5, mid: 1.0, high: 2.5 },
  bass: { label: 'Deep Ambient', low: 5.5, mid: -1.0, high: 0.5 },
  flat: { label: 'Flat', low: 0, mid: 0, high: 0 },
};

function loadSaved() {
  if (typeof window === 'undefined') return { tracks: [], volume: 0.7, shuffle: false, loop: true, eqPreset: 'warm' };
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return {
      tracks: Array.isArray(raw?.tracks) ? raw.tracks : [],
      volume: typeof raw?.volume === 'number' ? raw.volume : 0.7,
      shuffle: Boolean(raw?.shuffle),
      loop: raw?.loop !== undefined ? Boolean(raw.loop) : true,
      eqPreset: raw?.eqPreset && EQ_PRESETS[raw.eqPreset] ? raw.eqPreset : 'warm',
    };
  } catch {
    return { tracks: [], volume: 0.7, shuffle: false, loop: true, eqPreset: 'warm' };
  }
}

function savePrefs(state) {
  const payload = {
    tracks: state.tracks.filter((t) => !String(t.url || '').startsWith('blob:')),
    volume: state.volume,
    shuffle: state.shuffle,
    loop: state.loop,
    eqPreset: state.eqPreset,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
  window.osApi?.data?.saveMusicPrefs?.(payload).catch(() => {});
}

function getEngine() {
  if (typeof window === 'undefined') return null;
  if (!window.__osMusicEngine) {
    window.__osMusicEngine = {
      audioEl: null,
      audioCtx: null,
      lowFilter: null,
      midFilter: null,
      highFilter: null,
      gainNode: null,
      loadedPath: null,
    };
  }
  return window.__osMusicEngine;
}

function applyEqToNodes(presetId) {
  const eng = getEngine();
  const preset = EQ_PRESETS[presetId] || EQ_PRESETS.warm;
  if (!eng?.audioCtx || !eng.lowFilter || !eng.midFilter || !eng.highFilter) return;
  const t = eng.audioCtx.currentTime;
  eng.lowFilter.gain.setTargetAtTime(preset.low, t, 0.04);
  eng.midFilter.gain.setTargetAtTime(preset.mid, t, 0.04);
  eng.highFilter.gain.setTargetAtTime(preset.high, t, 0.04);
}

function ensureAudio(get, set) {
  const eng = getEngine();
  if (!eng) return null;

  if (!eng.audioEl) {
    const audioEl = new Audio();
    audioEl.preload = 'auto';
    audioEl.volume = get().volume;
    eng.audioEl = audioEl;

    audioEl.addEventListener('play', () => set({ isPlaying: true }));
    audioEl.addEventListener('pause', () => set({ isPlaying: false }));
    audioEl.addEventListener('ended', () => {
      const { tracks, loop } = get();
      if (tracks.length === 0) {
        set({ isPlaying: false });
        return;
      }
      if (loop || tracks.length > 1) {
        get().next();
      } else {
        set({ isPlaying: false });
      }
    });
    audioEl.addEventListener('error', () => {
      set({ isPlaying: false });
    });
  }

  return eng.audioEl;
}

const initial = loadSaved();

export const useMusicStore = create((set, get) => ({
  tracks: initial.tracks,
  currentIndex: 0,
  isPlaying: false,
  shuffle: initial.shuffle,
  loop: initial.loop,
  volume: initial.volume,
  eqPreset: initial.eqPreset,

  hydrateFromDb: async () => {
    const saved = await window.osApi?.data?.getMusicPrefs?.();
    if (saved && Array.isArray(saved.tracks) && saved.tracks.length > 0) {
      set({
        tracks: saved.tracks,
        volume: typeof saved.volume === 'number' ? saved.volume : get().volume,
        shuffle: Boolean(saved.shuffle),
        loop: saved.loop !== undefined ? Boolean(saved.loop) : get().loop,
        eqPreset: saved.eqPreset || get().eqPreset,
      });
    }
  },

  setEqPreset: (presetId) => {
    if (!EQ_PRESETS[presetId]) return;
    applyEqToNodes(presetId);
    set((s) => {
      const next = { ...s, eqPreset: presetId };
      savePrefs(next);
      return { eqPreset: presetId };
    });
  },

  playIndex: (idx) => {
    const { tracks } = get();
    if (!tracks.length) return;
    const safeIdx = ((idx % tracks.length) + tracks.length) % tracks.length;
    const track = tracks[safeIdx];
    const audio = ensureAudio(get, set);
    const eng = getEngine();
    if (!audio || !eng || !track?.url) return;
    if (eng.loadedPath !== track.path) {
      audio.src = track.url;
      eng.loadedPath = track.path;
    }
    if (eng.gainNode && eng.audioCtx) {
      eng.gainNode.gain.setTargetAtTime(get().volume, eng.audioCtx.currentTime, 0.02);
    } else {
      audio.volume = get().volume;
    }
    audio.play().catch((err) => {
      console.error('Audio play failed:', err);
      set({ isPlaying: false });
    });
    set({ currentIndex: safeIdx, isPlaying: true });
  },

  togglePlay: () => {
    const { tracks, currentIndex, isPlaying } = get();
    if (!tracks.length) return;
    const audio = ensureAudio(get, set);
    const eng = getEngine();
    if (!audio || !eng) return;
    if (isPlaying || !audio.paused) {
      audio.pause();
      set({ isPlaying: false });
    } else {
      const track = tracks[currentIndex] || tracks[0];
      if (!audio.src || eng.loadedPath !== track.path) {
        audio.src = track.url;
        eng.loadedPath = track.path;
      }
      if (eng.gainNode && eng.audioCtx) {
        eng.gainNode.gain.setTargetAtTime(get().volume, eng.audioCtx.currentTime, 0.02);
      } else {
        audio.volume = get().volume;
      }
      audio.play().catch((err) => {
        console.error('Audio resume failed:', err);
        set({ isPlaying: false });
      });
      set({ isPlaying: true });
    }
  },

  stop: () => {
    const audio = ensureAudio(get, set);
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    set({ isPlaying: false });
  },

  next: () => {
    const { tracks, currentIndex, shuffle } = get();
    if (!tracks.length) return;
    if (shuffle && tracks.length > 1) {
      let rand = Math.floor(Math.random() * tracks.length);
      if (rand === currentIndex) rand = (currentIndex + 1) % tracks.length;
      get().playIndex(rand);
    } else {
      get().playIndex(currentIndex + 1);
    }
  },

  prev: () => {
    const { tracks, currentIndex } = get();
    if (!tracks.length) return;
    get().playIndex(currentIndex - 1);
  },

  toggleShuffle: () => {
    set((s) => {
      const next = { ...s, shuffle: !s.shuffle };
      savePrefs(next);
      return { shuffle: next.shuffle };
    });
  },

  toggleLoop: () => {
    set((s) => {
      const next = { ...s, loop: !s.loop };
      savePrefs(next);
      return { loop: next.loop };
    });
  },

  setVolume: (val) => {
    const clamped = Math.max(0, Math.min(1, Number(val)));
    const audio = ensureAudio(get, set);
    const eng = getEngine();
    if (eng?.gainNode && eng.audioCtx) {
      eng.gainNode.gain.setTargetAtTime(clamped, eng.audioCtx.currentTime, 0.03);
    } else if (audio) {
      audio.volume = clamped;
    }
    set((s) => {
      const next = { ...s, volume: clamped };
      savePrefs(next);
      return { volume: clamped };
    });
  },

  addTracks: (newTracks) => {
    if (!Array.isArray(newTracks) || newTracks.length === 0) return;
    set((s) => {
      const existingPaths = new Set(s.tracks.map((t) => t.path));
      const unique = newTracks.filter((t) => t.path && !existingPaths.has(t.path));
      const merged = [...s.tracks, ...unique];
      const next = { ...s, tracks: merged };
      savePrefs(next);
      return { tracks: merged };
    });
  },

  removeTrack: (path) => {
    set((s) => {
      const filtered = s.tracks.filter((t) => t.path !== path);
      const nextIdx = Math.min(s.currentIndex, Math.max(0, filtered.length - 1));
      const next = { ...s, tracks: filtered, currentIndex: nextIdx };
      savePrefs(next);
      return { tracks: filtered, currentIndex: nextIdx };
    });
  },

  clearTracks: () => {
    get().stop();
    set((s) => {
      const next = { ...s, tracks: [], currentIndex: 0 };
      savePrefs(next);
      return { tracks: [], currentIndex: 0 };
    });
  },

  pickLocalFiles: async () => {
    if (window.osApi?.system?.pickAudioFiles) {
      const files = await window.osApi.system.pickAudioFiles();
      if (files?.length) {
        const wasEmpty = get().tracks.length === 0;
        get().addTracks(files);
        if (wasEmpty) get().playIndex(0);
      }
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'audio/*';
    input.multiple = true;
    input.onchange = () => {
      const list = Array.from(input.files || []).map((f) => ({
        path: `${f.name}-${f.size}`,
        name: f.name.replace(/\.[^/.]+$/, ''),
        url: URL.createObjectURL(f),
      }));
      if (list.length) {
        const wasEmpty = get().tracks.length === 0;
        get().addTracks(list);
        if (wasEmpty) get().playIndex(0);
      }
    };
    input.click();
  },

  pickLocalFolder: async () => {
    if (window.osApi?.system?.pickAudioFolder) {
      const files = await window.osApi.system.pickAudioFolder();
      if (files?.length) {
        const wasEmpty = get().tracks.length === 0;
        get().addTracks(files);
        if (wasEmpty) get().playIndex(0);
      }
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.webkitdirectory = true;
    input.multiple = true;
    input.onchange = () => {
      const list = Array.from(input.files || [])
        .filter((f) => /\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i.test(f.name))
        .map((f) => ({
          path: `${f.webkitRelativePath || f.name}-${f.size}`,
          name: f.name.replace(/\.[^/.]+$/, ''),
          url: URL.createObjectURL(f),
        }));
      if (list.length) {
        const wasEmpty = get().tracks.length === 0;
        get().addTracks(list);
        if (wasEmpty) get().playIndex(0);
      }
    };
    input.click();
  },
}));
