import { create } from "zustand";
import type { AudioSource, VizMode } from "./types";
import type { EngineErrorCode } from "./audio-engine";
import type { VoiceGender } from "./voice-register";

const PREFS_KEY = "aether-prefs-v2";

type Prefs = {
  mode: VizMode;
  themeId: string;
  sensitivity: number;
  volume: number;
  voiceGender: VoiceGender;
};

function loadPrefs(): Partial<Prefs> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return JSON.parse(raw) as Prefs;
    const legacy = localStorage.getItem("aether-prefs-v1");
    return legacy ? (JSON.parse(legacy) as Prefs) : {};
  } catch {
    return {};
  }
}

export type FloatRect = { x: number; y: number; w: number; h: number };

type EnginePatch = {
  source: AudioSource;
  playing: boolean;
  pending: boolean;
  fileName: string | null;
  duration: number;
  currentTime: number;
  error: string | null;
  errorCode: EngineErrorCode;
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
  errorCode: EngineErrorCode;
  mode: VizMode;
  themeId: string;
  sensitivity: number;
  fullscreen: boolean;
  chromeVisible: boolean;
  dragging: boolean;
  voiceGender: VoiceGender;
  floating: boolean;
  floatRect: FloatRect;
  setMode: (mode: VizMode) => void;
  setThemeId: (themeId: string) => void;
  setSensitivity: (sensitivity: number) => void;
  setVolume: (volume: number) => void;
  setFullscreen: (fullscreen: boolean) => void;
  setChromeVisible: (chromeVisible: boolean) => void;
  setDragging: (dragging: boolean) => void;
  setVoiceGender: (voiceGender: VoiceGender) => void;
  setFloating: (floating: boolean) => void;
  setFloatRect: (floatRect: FloatRect) => void;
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
    voiceGender: s.voiceGender,
  };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota */
  }
}

export function defaultFloatRect(): FloatRect {
  if (typeof window === "undefined") return { x: 24, y: 24, w: 720, h: 520 };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(840, Math.max(320, vw - 48));
  const h = Math.min(620, Math.max(400, vh - 48));
  return {
    x: Math.round((vw - w) / 2),
    y: Math.round((vh - h) / 2),
    w,
    h,
  };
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
  errorCode: null,
  mode: prefs.mode ?? "halo",
  themeId: prefs.themeId ?? "porcelain",
  sensitivity: prefs.sensitivity ?? 1.15,
  fullscreen: false,
  chromeVisible: true,
  dragging: false,
  voiceGender: prefs.voiceGender ?? "man",
  floating: false,
  floatRect: defaultFloatRect(),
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
  setVoiceGender: (voiceGender) =>
    set((s) => {
      persist({ ...s, voiceGender });
      return { voiceGender };
    }),
  setFloating: (floating) =>
    set((s) => ({
      floating,
      floatRect: floating && !s.floating ? defaultFloatRect() : s.floatRect,
    })),
  setFloatRect: (floatRect) => set({ floatRect }),
  hydrateEngine: (patch) => set(patch),
}));
