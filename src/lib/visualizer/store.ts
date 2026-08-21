import { create } from "zustand";
import type { AudioSource, VizMode } from "./types";

const PREFS_KEY = "aether-prefs-v1";

type Prefs = {
  mode: VizMode;
  themeId: string;
  sensitivity: number;
  volume: number;
};

function loadPrefs(): Partial<Prefs> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? (JSON.parse(raw) as Prefs) : {};
  } catch {
    return {};
  }
}

type EnginePatch = {
  source: AudioSource;
  playing: boolean;
  pending: boolean;
  fileName: string | null;
  duration: number;
  currentTime: number;
  error: string | null;
};

type VizState = {
  source: AudioSource;
  playing: boolean;
  pending: boolean;
  fileName: string | null;
  duration: number;
  currentTime: number;
  volume: number;
  error: string | null;
  mode: VizMode;
  themeId: string;
  sensitivity: number;
  fullscreen: boolean;
  chromeVisible: boolean;
  dragging: boolean;
  setMode: (mode: VizMode) => void;
  setThemeId: (themeId: string) => void;
  setSensitivity: (sensitivity: number) => void;
  setVolume: (volume: number) => void;
  setFullscreen: (fullscreen: boolean) => void;
  setChromeVisible: (chromeVisible: boolean) => void;
  setDragging: (dragging: boolean) => void;
  hydrateEngine: (patch: EnginePatch) => void;
};

const prefs = loadPrefs();

function persist(s: VizState) {
  if (typeof window === "undefined") return;
  const next: Prefs = {
    mode: s.mode,
    themeId: s.themeId,
    sensitivity: s.sensitivity,
    volume: s.volume,
  };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota */
  }
}

export const useVizStore = create<VizState>((set) => ({
  source: "idle",
  playing: false,
  pending: false,
  fileName: null,
  duration: 0,
  currentTime: 0,
  volume: prefs.volume ?? 0.85,
  error: null,
  mode: prefs.mode ?? "halo",
  themeId: prefs.themeId ?? "porcelain",
  sensitivity: prefs.sensitivity ?? 1.15,
  fullscreen: false,
  chromeVisible: true,
  dragging: false,
  setMode: (mode) =>
    set((s) => {
      persist({ ...s, mode });
      return { mode };
    }),
  setThemeId: (themeId) =>
    set((s) => {
      persist({ ...s, themeId });
      return { themeId };
    }),
  setSensitivity: (sensitivity) =>
    set((s) => {
      persist({ ...s, sensitivity });
      return { sensitivity };
    }),
  setVolume: (volume) =>
    set((s) => {
      persist({ ...s, volume });
      return { volume };
    }),
  setFullscreen: (fullscreen) => set({ fullscreen }),
  setChromeVisible: (chromeVisible) => set({ chromeVisible }),
  setDragging: (dragging) => set({ dragging }),
  hydrateEngine: (patch) => set(patch),
}));
