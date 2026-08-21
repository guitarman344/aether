import { hzToNote } from "./spectrum";

export type VoiceGender = "man" | "woman";

export type RegisterId =
  | "basso"
  | "baritono"
  | "tenore"
  | "contralto"
  | "mezzosoprano"
  | "soprano";

export type VoiceRegister = {
  id: RegisterId;
  name: string;
  blurb: string;
  center: number;
  low: number;
  high: number;
};

export const MALE_REGISTERS: VoiceRegister[] = [
  { id: "basso", name: "Basso", blurb: "low male", center: 110, low: 82, high: 165 },
  { id: "baritono", name: "Baritono", blurb: "mid male", center: 140, low: 98, high: 220 },
  { id: "tenore", name: "Tenore", blurb: "high male", center: 185, low: 131, high: 294 },
];

export const FEMALE_REGISTERS: VoiceRegister[] = [
  { id: "contralto", name: "Contralto", blurb: "low female", center: 196, low: 155, high: 330 },
  {
    id: "mezzosoprano",
    name: "Mezzosoprano",
    blurb: "mid female",
    center: 247,
    low: 185,
    high: 440,
  },
  { id: "soprano", name: "Soprano", blurb: "high female", center: 330, low: 220, high: 659 },
];

export function registersFor(gender: VoiceGender): VoiceRegister[] {
  return gender === "man" ? MALE_REGISTERS : FEMALE_REGISTERS;
}

export function pitchWindow(gender: VoiceGender): { minHz: number; maxHz: number } {
  return gender === "man" ? { minHz: 70, maxHz: 320 } : { minHz: 140, maxHz: 560 };
}

export type VoiceReading = {
  hz: number;
  note: string;
  cents: number;
  clarity: number;
  voiced: boolean;
  samples: number;
  medianHz: number;
  lowHz: number;
  highHz: number;
  register: VoiceRegister | null;
  confidence: number;
};

const EMPTY: VoiceReading = {
  hz: 0,
  note: "—",
  cents: 0,
  clarity: 0,
  voiced: false,
  samples: 0,
  medianHz: 0,
  lowHz: 0,
  highHz: 0,
  register: null,
  confidence: 0,
};

export class VoiceTracker {
  private frames: number[] = [];
  private live = 0;
  private silent = 0;
  private last: VoiceReading = EMPTY;

  reset() {
    this.frames = [];
    this.live = 0;
    this.silent = 0;
    this.last = EMPTY;
  }

  push(hz: number, clarity: number, gender: VoiceGender): VoiceReading {
    const voiced = hz > 0 && clarity >= 0.42;
    if (!voiced) {
      this.silent += 1;
      if (this.silent > 18) this.live = 0;
      this.last = {
        ...this.last,
        hz: this.live,
        note: this.live ? hzToNote(this.live).name : "—",
        cents: this.live ? hzToNote(this.live).cents : 0,
        clarity: 0,
        voiced: false,
      };
      return this.last;
    }

    this.silent = 0;
    this.live = this.live === 0 ? hz : this.live * 0.72 + hz * 0.28;
    this.frames.push(hz);
    if (this.frames.length > 240) this.frames.shift();

    const sorted = [...this.frames].sort((a, b) => a - b);
    const medianHz = sorted[Math.floor(sorted.length / 2)] ?? hz;
    const lowHz = sorted[0] ?? hz;
    const highHz = sorted[sorted.length - 1] ?? hz;
    const register = classifyRegister(medianHz, gender);
    const samples = this.frames.length;
    const spread = Math.log2((highHz + 1) / (lowHz + 1));
    const confidence = Math.min(
      1,
      (samples / 90) * 0.7 + Math.max(0, 1 - spread / 1.6) * 0.3,
    );
    const note = hzToNote(this.live);

    this.last = {
      hz: this.live,
      note: note.name,
      cents: note.cents,
      clarity,
      voiced: true,
      samples,
      medianHz,
      lowHz,
      highHz,
      register: samples >= 20 ? register : null,
      confidence,
    };
    return this.last;
  }

  get(): VoiceReading {
    return this.last;
  }
}

export function classifyRegister(hz: number, gender: VoiceGender): VoiceRegister {
  if (gender === "man") {
    if (hz < 108) return MALE_REGISTERS[0]!;
    if (hz < 158) return MALE_REGISTERS[1]!;
    return MALE_REGISTERS[2]!;
  }
  if (hz < 195) return FEMALE_REGISTERS[0]!;
  if (hz < 255) return FEMALE_REGISTERS[1]!;
  return FEMALE_REGISTERS[2]!;
}

export const voiceTracker = new VoiceTracker();
