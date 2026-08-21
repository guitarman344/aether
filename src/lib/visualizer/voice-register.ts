import { hzToNote } from "./spectrum";

export type VoiceGender = "man" | "woman";
export type ExamStep = "speak" | "low" | "high";
export type ExamMode = "ready" | "brief" | "listen" | "review" | "done";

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
  speak: number;
  low: number;
  high: number;
};

export const MALE_REGISTERS: VoiceRegister[] = [
  { id: "basso", name: "Basso", blurb: "low male", speak: 98, low: 82, high: 330 },
  { id: "baritono", name: "Baritono", blurb: "mid male", speak: 125, low: 110, high: 440 },
  { id: "tenore", name: "Tenore", blurb: "high male", speak: 160, low: 131, high: 523 },
];

export const FEMALE_REGISTERS: VoiceRegister[] = [
  { id: "contralto", name: "Contralto", blurb: "low female", speak: 185, low: 175, high: 698 },
  { id: "mezzosoprano", name: "Mezzosoprano", blurb: "mid female", speak: 220, low: 196, high: 880 },
  { id: "soprano", name: "Soprano", blurb: "high female", speak: 250, low: 262, high: 1047 },
];

export function registersFor(gender: VoiceGender): VoiceRegister[] {
  return gender === "man" ? MALE_REGISTERS : FEMALE_REGISTERS;
}

export function pitchWindow(
  gender: VoiceGender,
  step: ExamStep | null = null,
): { minHz: number; maxHz: number } {
  if (step === "low") {
    return gender === "man" ? { minHz: 65, maxHz: 250 } : { minHz: 110, maxHz: 380 };
  }
  if (step === "high") {
    return gender === "man" ? { minHz: 130, maxHz: 720 } : { minHz: 180, maxHz: 1100 };
  }
  if (step === "speak") {
    return gender === "man" ? { minHz: 70, maxHz: 280 } : { minHz: 130, maxHz: 420 };
  }
  return gender === "man" ? { minHz: 70, maxHz: 520 } : { minHz: 110, maxHz: 900 };
}

export type PhaseCapture = {
  medianHz: number;
  edgeHz: number;
  frames: number;
};

export type CoverageLabel = "yes" | "partial" | "no";

export type RegisterCoverage = {
  register: VoiceRegister;
  coverage: number;
  label: CoverageLabel;
};

export type Classification = {
  headline: string;
  speakSits: VoiceRegister | null;
  coverage: RegisterCoverage[];
  speakHz: number;
  lowHz: number;
  highHz: number;
  used: { speak: boolean; low: boolean; high: boolean };
  extensionNote: string | null;
};

export type ExamSnapshot = {
  mode: ExamMode;
  step: ExamStep;
  liveHz: number;
  liveNote: string;
  liveCents: number;
  voiced: boolean;
  locked: boolean;
  progress: number;
  capture: PhaseCapture | null;
  result: Classification | null;
  status: string;
};

const SPEAK_TARGET = 150;
const HOLD_TARGET = 100;
const ONSET_SKIP = 20;
const SPEAK_CLARITY = 0.5;
const HOLD_CLARITY = 0.52;
const LOCK_STDEV = 0.5;
const LOCK_BAND = 1;
const DRIFT_RESET = 1.8;

const STEPS: ExamStep[] = ["speak", "low", "high"];

export function hzToMidi(hz: number): number {
  return 69 + 12 * Math.log2(Math.max(hz, 1) / 440);
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function stdevSemitones(values: number[]): number {
  if (values.length < 6) return 99;
  const midi = values.map(hzToMidi);
  const mean = midi.reduce((a, b) => a + b, 0) / midi.length;
  const v = midi.reduce((a, m) => a + (m - mean) ** 2, 0) / midi.length;
  return Math.sqrt(v);
}

function overlapCoverage(userLow: number, userHigh: number, rLow: number, rHigh: number): number {
  const u1 = hzToMidi(userLow);
  const u2 = hzToMidi(userHigh);
  const r1 = hzToMidi(rLow);
  const r2 = hzToMidi(rHigh);
  const span = Math.max(0.01, r2 - r1);
  const overlap = Math.max(0, Math.min(u2, r2) - Math.max(u1, r1));
  return Math.min(1, overlap / span);
}

function coverageLabel(
  userLow: number,
  userHigh: number,
  register: VoiceRegister,
  coverage: number,
): CoverageLabel {
  const reachesLow = hzToMidi(userLow) <= hzToMidi(register.low) + 3;
  const reachesHigh = hzToMidi(userHigh) >= hzToMidi(register.high) - 3.5;
  if (reachesLow && reachesHigh && coverage >= 0.5) return "yes";
  if (coverage >= 0.38) return "partial";
  return "no";
}

export function classifyFromExam(
  gender: VoiceGender,
  parts: { speakHz?: number; lowHz?: number; highHz?: number },
): Classification | null {
  const used = {
    speak: !!parts.speakHz,
    low: !!parts.lowHz,
    high: !!parts.highHz,
  };
  if (!used.speak && !used.low && !used.high) return null;

  const list = registersFor(gender);
  const lowHz = parts.lowHz ?? parts.speakHz ?? 0;
  const highHz = parts.highHz ?? parts.speakHz ?? 0;
  const speakHz = parts.speakHz ?? 0;

  const coverage: RegisterCoverage[] = list.map((register) => {
    const amount =
      lowHz && highHz ? overlapCoverage(lowHz, highHz, register.low, register.high) : 0;
    return {
      register,
      coverage: amount,
      label: lowHz && highHz ? coverageLabel(lowHz, highHz, register, amount) : "no",
    };
  });

  const yes = coverage.filter((c) => c.label === "yes");
  const partial = coverage.filter((c) => c.label === "partial");
  const named = yes.length ? yes : partial;
  let headline = "Range";
  if (named.length === 1) headline = named[0]!.register.name;
  else if (named.length > 1) {
    headline = `${named[0]!.register.name} – ${named[named.length - 1]!.register.name}`;
  }

  let speakSits: VoiceRegister | null = null;
  if (speakHz) {
    speakSits = list.reduce((best, r) =>
      Math.abs(hzToMidi(speakHz) - hzToMidi(r.speak)) <
      Math.abs(hzToMidi(speakHz) - hzToMidi(best.speak))
        ? r
        : best,
    );
  }

  let extensionNote: string | null = null;
  if (gender === "man" && highHz > 523) {
    const note = hzToNote(highHz).name;
    extensionNote = `${note} sits above a typical tenor high C — likely head voice or falsetto.`;
  } else if (gender === "man" && highHz > 392 && speakHz > 0 && speakHz < 150) {
    extensionNote = "The top of this range may include head voice.";
  } else if (gender === "woman" && highHz > 1047) {
    extensionNote = "The top sits above a typical soprano high C.";
  }

  return {
    headline,
    speakSits,
    coverage,
    speakHz,
    lowHz,
    highHz,
    used,
    extensionNote,
  };
}

function asCapture(frames: number[]): PhaseCapture | null {
  if (frames.length < 8) return null;
  const hz = median(frames);
  return { medianHz: hz, edgeHz: hz, frames: frames.length };
}

export const STEP_COPY: Record<
  ExamStep,
  { n: string; title: string; brief: string; listen: string; review: string }
> = {
  speak: {
    n: "1 / 3",
    title: "Speak",
    brief: "When you are ready, talk in a natural voice for a few seconds.",
    listen: "Keep talking — conversational, not sung.",
    review: "Speaking pitch captured. Continue when you want the lowest note.",
  },
  low: {
    n: "2 / 3",
    title: "Lowest note",
    brief: "Take a breath. Then hum the lowest pitch you can hold without strain.",
    listen: "Hold that low note steady. The bar fills only while it stays locked.",
    review: "Lowest note captured. Continue when you want the highest note.",
  },
  high: {
    n: "3 / 3",
    title: "Highest note",
    brief: "Rest a moment. Then hum the highest pitch you can hold without strain.",
    listen: "Hold that high note steady. The bar fills only while it stays locked.",
    review: "Highest note captured. Continue to see your register.",
  },
};

export class VoiceExam {
  mode: ExamMode = "ready";
  step: ExamStep = "speak";
  private raw: number[] = [];
  private locked: number[] = [];
  private lockHz = 0;
  private onset = 0;
  private speak: PhaseCapture | null = null;
  private low: PhaseCapture | null = null;
  private high: PhaseCapture | null = null;
  private live = 0;
  private silent = 0;
  private result: Classification | null = null;

  reset() {
    this.mode = "ready";
    this.step = "speak";
    this.clearBuffers();
    this.speak = null;
    this.low = null;
    this.high = null;
    this.live = 0;
    this.silent = 0;
    this.result = null;
  }

  begin() {
    this.reset();
    this.mode = "brief";
    this.step = "speak";
  }

  startListen() {
    if (this.mode !== "brief") return this.snapshot();
    this.clearBuffers();
    this.onset = ONSET_SKIP;
    this.mode = "listen";
    return this.snapshot();
  }

  retryStep() {
    if (this.mode !== "review") return this.snapshot();
    this.setCapture(null);
    this.clearBuffers();
    this.mode = "brief";
    return this.snapshot();
  }

  continue(gender: VoiceGender) {
    if (this.mode === "ready") {
      this.begin();
      return this.snapshot();
    }
    if (this.mode !== "review") return this.snapshot();
    const idx = STEPS.indexOf(this.step);
    const next = STEPS[idx + 1];
    if (!next) {
      this.mode = "done";
      this.result = classifyFromExam(gender, {
        speakHz: this.speak?.medianHz,
        lowHz: this.low?.edgeHz,
        highHz: this.high?.edgeHz,
      });
      return this.snapshot();
    }
    this.step = next;
    this.clearBuffers();
    this.mode = "brief";
    return this.snapshot();
  }

  push(hz: number, clarity: number): ExamSnapshot {
    const voiced = hz > 0 && clarity >= (this.step === "speak" ? SPEAK_CLARITY : HOLD_CLARITY);
    if (voiced) {
      this.silent = 0;
      this.live = this.live === 0 ? hz : this.live * 0.62 + hz * 0.38;
    } else {
      this.silent += 1;
      if (this.silent > 18) this.live = 0;
      if (this.mode === "listen" && this.step !== "speak" && this.silent > 12) {
        this.locked = [];
        this.lockHz = 0;
      }
    }

    if (this.mode !== "listen" || !voiced) return this.snapshot();

    if (this.onset > 0) {
      this.onset -= 1;
      return this.snapshot();
    }

    if (this.step === "speak") this.collectSpeak(hz);
    else this.collectHold(hz);

    if (this.qualityMet()) this.finishListen();
    return this.snapshot();
  }

  private collectSpeak(hz: number) {
    const mid = this.raw.length ? median(this.raw) : 0;
    if (mid && Math.abs(hzToMidi(hz) - hzToMidi(mid)) > 9) return;
    this.raw.push(hz);
    if (this.raw.length > 480) this.raw.shift();
  }

  private collectHold(hz: number) {
    this.raw.push(hz);
    if (this.raw.length > 240) this.raw.shift();
    const recent = this.raw.slice(-22);
    const stable = stdevSemitones(recent) <= LOCK_STDEV;
    if (!stable) {
      if (this.lockHz && Math.abs(hzToMidi(hz) - hzToMidi(this.lockHz)) > DRIFT_RESET) {
        this.locked = [];
        this.lockHz = 0;
      }
      return;
    }
    if (!this.lockHz) this.lockHz = median(recent);
    const delta = Math.abs(hzToMidi(hz) - hzToMidi(this.lockHz));
    if (delta > DRIFT_RESET) {
      this.locked = [];
      this.lockHz = median(recent);
      return;
    }
    if (delta > LOCK_BAND) return;
    this.locked.push(hz);
    this.lockHz = this.lockHz * 0.92 + hz * 0.08;
    if (this.locked.length > HOLD_TARGET + 20) this.locked.shift();
  }

  private qualityMet(): boolean {
    if (this.step === "speak") return this.raw.length >= SPEAK_TARGET;
    return this.locked.length >= HOLD_TARGET;
  }

  private finishListen() {
    const frames = this.step === "speak" ? this.raw : this.locked;
    this.setCapture(asCapture(frames));
    this.clearBuffers();
    this.mode = "review";
  }

  private setCapture(cap: PhaseCapture | null) {
    if (this.step === "speak") this.speak = cap;
    if (this.step === "low") this.low = cap;
    if (this.step === "high") this.high = cap;
  }

  private currentCapture(): PhaseCapture | null {
    if (this.step === "speak") return this.speak;
    if (this.step === "low") return this.low;
    return this.high;
  }

  private clearBuffers() {
    this.raw = [];
    this.locked = [];
    this.lockHz = 0;
    this.onset = 0;
  }

  private progressValue(): number {
    if (this.mode !== "listen") return this.mode === "review" || this.mode === "done" ? 1 : 0;
    if (this.step === "speak") return Math.min(1, this.raw.length / SPEAK_TARGET);
    return Math.min(1, this.locked.length / HOLD_TARGET);
  }

  private statusLine(): string {
    if (this.mode === "brief") return "Press start when you are ready. Nothing is recorded yet.";
    if (this.mode === "review") {
      const cap = this.currentCapture();
      return cap ? `${hzToNote(cap.medianHz).name} · ${Math.round(cap.medianHz)} Hz` : "Captured";
    }
    if (this.mode !== "listen") return "";
    if (!this.live) return "Waiting for voice";
    if (this.step === "speak") return "Keep talking";
    if (this.lockHz && this.locked.length > 8) return "Locked — keep holding";
    return "Find a steady pitch";
  }

  snapshot(): ExamSnapshot {
    const note = hzToNote(this.live);
    return {
      mode: this.mode,
      step: this.step,
      liveHz: this.live,
      liveNote: note.name,
      liveCents: note.cents,
      voiced: this.live > 0 && this.silent < 10,
      locked: this.lockHz > 0 && this.locked.length > 8,
      progress: this.progressValue(),
      capture: this.currentCapture(),
      result: this.result,
      status: this.statusLine(),
    };
  }
}

export const voiceExam = new VoiceExam();
