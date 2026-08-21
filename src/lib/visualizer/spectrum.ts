/** Log-ish bar mapping matches audio-engine.sample (pow 1.7 over 72% of bins). */
export const USABLE_FRAC = 0.72;
export const BAR_POW = 1.7;
export const DEFAULT_RATE = 44100;
export const FFT_SIZE = 2048;

export const FREQ_MARKERS = [
  60, 125, 250, 500, 1000, 2000, 4000, 8000, 16000,
] as const;

const NOTE_NAMES = [
  "C",
  "C♯",
  "D",
  "D♯",
  "E",
  "F",
  "F♯",
  "G",
  "G♯",
  "A",
  "A♯",
  "B",
] as const;

export function usableHz(sampleRate: number): number {
  return (sampleRate / 2) * USABLE_FRAC;
}

/** 0..1 position along the visualizer axis for a frequency. */
export function tForHz(hz: number, sampleRate: number): number {
  const span = usableHz(sampleRate);
  if (span <= 0 || hz <= 0) return 0;
  return Math.min(1, Math.max(0, Math.pow(hz / span, 1 / BAR_POW)));
}

export function hzForT(t: number, sampleRate: number): number {
  return Math.pow(Math.min(1, Math.max(0, t)), BAR_POW) * usableHz(sampleRate);
}

export function formatHz(hz: number): string {
  if (!Number.isFinite(hz) || hz < 8) return "—";
  if (hz >= 10000) return `${Math.round(hz / 1000)}k`;
  if (hz >= 1000) {
    const k = hz / 1000;
    const text = k >= 10 ? k.toFixed(0) : k.toFixed(1);
    return `${text.replace(/\.0$/, "")}k`;
  }
  return `${Math.round(hz)}`;
}

export function hzToNote(hz: number): { name: string; cents: number } {
  if (!Number.isFinite(hz) || hz < 20 || hz > 12000) {
    return { name: "—", cents: 0 };
  }
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  const name = `${NOTE_NAMES[(midi + 1200) % 12]!}${Math.floor(midi / 12) - 1}`;
  const exact = 440 * Math.pow(2, (midi - 69) / 12);
  const cents = Math.round(1200 * Math.log2(hz / exact));
  return { name, cents };
}

export function formatCents(cents: number): string {
  if (cents === 0) return "0¢";
  return `${cents > 0 ? "+" : ""}${cents}¢`;
}

export function markersForWidth(width: number): number[] {
  if (width < 420) return [60, 250, 1000, 4000, 16000];
  if (width < 720) return [60, 125, 250, 500, 1000, 4000, 16000];
  return [...FREQ_MARKERS];
}
