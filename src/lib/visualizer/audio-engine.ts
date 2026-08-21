import { BAR_COUNT } from "./types";
import type { AudioSource } from "./types";

type FreqBuffer = Uint8Array<ArrayBuffer>;

const NOTES = [220, 246.94, 261.63, 293.66, 329.63, 392, 440];

function asFreqBuffer(bytes: Uint8Array): FreqBuffer {
  return bytes as unknown as FreqBuffer;
}

export function isAudioFile(file: File): boolean {
  if (file.type.startsWith("audio")) return true;
  return /\.(mp3|wav|m4a|aac|ogg|flac|webm|opus)$/i.test(file.name);
}

export type EngineSnapshot = {
  bass: number;
  mid: number;
  treble: number;
  rms: number;
};

export type EngineStatus = {
  source: AudioSource;
  playing: boolean;
  pending: boolean;
  fileName: string | null;
  duration: number;
  currentTime: number;
  volume: number;
  error: string | null;
  contextState: AudioContextState | "none";
};

type StatusListener = (status: EngineStatus) => void;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = window.setTimeout(() => {
      reject(new Error(label));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(id);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(id);
        reject(err);
      },
    );
  });
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private outGain: GainNode | null = null;
  private freqBytes = new Uint8Array(0);
  private timeBytes = new Uint8Array(0);
  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micStream: MediaStream | null = null;
  private objectUrl: string | null = null;
  private demoNodes: AudioScheduledSourceNode[] = [];
  private demoCleanup: (() => void) | null = null;
  private source: AudioSource = "idle";
  private fileName: string | null = null;
  private volume = 0.85;
  private error: string | null = null;
  private pending = false;
  private mutedOutput = false;
  private listeners = new Set<StatusListener>();

  subscribe(fn: StatusListener): () => void {
    this.listeners.add(fn);
    fn(this.getStatus());
    return () => this.listeners.delete(fn);
  }

  getStatus(): EngineStatus {
    const el = this.audioEl;
    const playing =
      this.source === "mic" ||
      (this.source === "demo" && !el) ||
      ((this.source === "file" || this.source === "demo") &&
        !!el &&
        !el.paused &&
        !el.ended);
    return {
      source: this.source,
      playing,
      pending: this.pending,
      fileName: this.fileName,
      duration: el && Number.isFinite(el.duration) ? el.duration : 0,
      currentTime: el ? el.currentTime : 0,
      volume: this.volume,
      error: this.error,
      contextState: this.ctx?.state ?? "none",
    };
  }

  private emit() {
    const status = this.getStatus();
    for (const fn of this.listeners) fn(status);
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AC({ latencyHint: "interactive" });
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.72;
      this.analyser.minDecibels = -90;
      this.analyser.maxDecibels = -15;
      this.outGain = this.ctx.createGain();
      this.outGain.gain.value = this.volume * this.volume;
      // Analyser must sit on the path to destination or some browsers
      // return silence from getByteFrequencyData.
      this.analyser.connect(this.outGain);
      this.outGain.connect(this.ctx.destination);
      this.freqBytes = new Uint8Array(this.analyser.frequencyBinCount);
      this.timeBytes = new Uint8Array(this.analyser.fftSize);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  async unlock(): Promise<AudioContext> {
    const ctx = this.ensureContext();
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        /* autoplay still blocked */
      }
    }
    return ctx;
  }

  resume() {
    if (this.ctx?.state === "suspended") void this.ctx.resume();
  }

  private setMutedOutput(muted: boolean) {
    this.mutedOutput = muted;
    if (!this.outGain || !this.ctx) return;
    const value = muted ? 0 : this.volume * this.volume;
    this.outGain.gain.setValueAtTime(value, this.ctx.currentTime);
  }

  private tap(node: AudioNode, toSpeakers: boolean) {
    if (!this.analyser) return;
    this.setMutedOutput(!toSpeakers);
    node.connect(this.analyser);
  }

  private stopMic() {
    this.micSource?.disconnect();
    this.micSource = null;
    this.micStream?.getTracks().forEach((t) => t.stop());
    this.micStream = null;
  }

  private stopDemo() {
    this.demoCleanup?.();
    this.demoCleanup = null;
    for (const n of this.demoNodes) {
      try {
        n.stop();
      } catch {
        /* already stopped */
      }
      try {
        n.disconnect();
      } catch {
        /* already disconnected */
      }
    }
    this.demoNodes = [];
  }

  private pauseFile() {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.loop = false;
    }
  }

  private disconnectSources() {
    this.stopMic();
    this.stopDemo();
    this.pauseFile();
    this.mediaSource?.disconnect();
  }

  private getAudioElement(): HTMLAudioElement {
    if (!this.audioEl) {
      const el = new Audio();
      el.crossOrigin = "anonymous";
      el.preload = "auto";
      el.addEventListener("ended", () => this.emit());
      el.addEventListener("timeupdate", () => this.emit());
      el.addEventListener("loadedmetadata", () => this.emit());
      el.addEventListener("pause", () => this.emit());
      el.addEventListener("play", () => this.emit());
      el.addEventListener("error", () => {
        this.error = "Could not play this file. Try another track.";
        this.emit();
      });
      this.audioEl = el;
    }
    return this.audioEl;
  }

  async startMic(): Promise<void> {
    this.error = null;
    this.pending = true;
    this.emit();
    const ctx = await this.unlock();
    this.disconnectSources();
    this.setMutedOutput(true);

    if (!navigator.mediaDevices?.getUserMedia) {
      this.pending = false;
      this.source = "idle";
      this.error =
        "This browser can't open the microphone. Open a track or play a pulse instead.";
      this.emit();
      return;
    }

    try {
      const stream = await withTimeout(
        navigator.mediaDevices.getUserMedia({ audio: true }),
        8000,
        "mic-timeout",
      );
      this.micStream = stream;
      this.micSource = ctx.createMediaStreamSource(stream);
      this.tap(this.micSource, false);
      this.source = "mic";
      this.fileName = null;
      this.pending = false;
      this.emit();
    } catch (err) {
      this.pending = false;
      this.source = "idle";
      const name = err instanceof DOMException ? err.name : "";
      const message = err instanceof Error ? err.message : "";
      if (name === "NotFoundError") {
        this.error = "No microphone found. Open a track or play a pulse.";
      } else if (name === "NotAllowedError" || message === "mic-timeout") {
        this.error =
          "Microphone isn't available here (permission or preview). Open a track or play a pulse.";
      } else {
        this.error =
          "Couldn't start the microphone. Open a track or play a pulse instead.";
      }
      this.emit();
    }
  }

  async loadFile(
    file: File,
    opts: { loop?: boolean; label?: string; asDemo?: boolean } = {},
  ): Promise<void> {
    this.error = null;
    this.pending = true;
    this.emit();
    const ctx = await this.unlock();
    this.disconnectSources();
    const el = this.getAudioElement();
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = URL.createObjectURL(file);
    el.loop = !!opts.loop;
    el.src = this.objectUrl;
    if (!this.mediaSource) {
      this.mediaSource = ctx.createMediaElementSource(el);
    }
    this.tap(this.mediaSource, true);
    this.source = opts.asDemo ? "demo" : "file";
    this.fileName = opts.label ?? file.name.replace(/\.[^/.]+$/, "");
    try {
      await el.play();
    } catch {
      this.error = "Press play to start the track.";
    }
    this.pending = false;
    this.emit();
  }

  async startDemo(): Promise<void> {
    this.error = null;
    this.pending = true;
    this.emit();
    try {
      const res = await fetch("/pulse.mp3", { cache: "force-cache" });
      if (!res.ok) throw new Error("missing-pulse");
      const blob = await res.blob();
      const file = new File([blob], "Pulse.mp3", { type: "audio/mpeg" });
      await this.loadFile(file, { loop: true, label: "Pulse", asDemo: true });
      return;
    } catch {
      this.startOscillatorDemo();
    }
  }

  private startOscillatorDemo() {
    const ctx = this.ensureContext();
    this.disconnectSources();

    const bus = ctx.createGain();
    bus.gain.value = 1;
    this.tap(bus, true);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2800;
    filter.Q.value = 0.7;
    filter.connect(bus);

    const bass = ctx.createOscillator();
    bass.type = "sawtooth";
    bass.frequency.value = 55;
    const bassFilter = ctx.createBiquadFilter();
    bassFilter.type = "lowpass";
    bassFilter.frequency.value = 180;
    const bassGain = ctx.createGain();
    bassGain.gain.value = 0.28;
    bass.connect(bassFilter);
    bassFilter.connect(bassGain);
    bassGain.connect(bus);
    bass.start();
    this.demoNodes.push(bass);

    for (const freq of [220, 329.63, 440]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = 0.07;
      osc.connect(g);
      g.connect(bus);
      osc.start();
      this.demoNodes.push(osc);
    }

    let step = 0;
    let nextTime = ctx.currentTime + 0.05;
    const interval = 60 / 92;

    const tick = () => {
      if (!this.ctx || this.source !== "demo") return;
      const now = this.ctx.currentTime;
      while (nextTime < now + 0.12) {
        const freq = NOTES[step % NOTES.length]!;
        const osc = this.ctx.createOscillator();
        osc.type = step % 7 === 0 ? "sawtooth" : "triangle";
        osc.frequency.value = freq * (step % 14 === 0 ? 0.5 : 1);
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, nextTime);
        env.gain.exponentialRampToValueAtTime(0.24, nextTime + 0.018);
        env.gain.exponentialRampToValueAtTime(0.0001, nextTime + 0.48);
        osc.connect(env);
        env.connect(filter);
        osc.start(nextTime);
        osc.stop(nextTime + 0.52);
        this.demoNodes.push(osc);
        nextTime += interval * (step % 8 === 7 ? 1.5 : 1);
        step += 1;
      }
    };

    const id = window.setInterval(tick, 50);
    tick();
    this.demoCleanup = () => {
      window.clearInterval(id);
      bus.disconnect();
      filter.disconnect();
    };

    this.source = "demo";
    this.fileName = "Pulse";
    this.pending = false;
    this.emit();
  }

  togglePlay() {
    if ((this.source === "file" || this.source === "demo") && this.audioEl) {
      if (this.audioEl.paused) {
        void this.unlock().then(() => this.audioEl?.play());
      } else {
        this.audioEl.pause();
      }
      this.emit();
      return;
    }
    if (this.source === "demo") {
      this.stopDemo();
      this.source = "idle";
      this.fileName = null;
      this.emit();
    }
  }

  seek(ratio: number) {
    if (!this.audioEl || !Number.isFinite(this.audioEl.duration)) return;
    this.audioEl.currentTime = Math.max(
      0,
      Math.min(this.audioEl.duration * ratio, this.audioEl.duration),
    );
    this.emit();
  }

  setVolume(value: number) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.outGain && this.ctx && !this.mutedOutput) {
      const g = this.volume * this.volume;
      this.outGain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.03);
    }
    this.emit();
  }

  sample(
    bars: Float32Array,
    waveform: Float32Array,
    sensitivity: number,
  ): EngineSnapshot {
    const empty: EngineSnapshot = { bass: 0, mid: 0, treble: 0, rms: 0 };
    if (!this.analyser) return empty;

    this.analyser.getByteFrequencyData(asFreqBuffer(this.freqBytes));
    this.analyser.getByteTimeDomainData(asFreqBuffer(this.timeBytes));

    const bins = this.freqBytes;
    const usable = Math.floor(bins.length * 0.72);
    const count = Math.min(BAR_COUNT, bars.length);
    const sens = sensitivity;

    for (let i = 0; i < count; i++) {
      const t0 = i / count;
      const t1 = (i + 1) / count;
      const i0 = Math.floor(Math.pow(t0, 1.7) * usable);
      const i1 = Math.max(i0 + 1, Math.floor(Math.pow(t1, 1.7) * usable));
      let sum = 0;
      for (let k = i0; k < i1; k++) sum += bins[k] ?? 0;
      const avg = sum / (i1 - i0) / 255;
      bars[i] = Math.min(1, Math.pow(avg, 0.8) * sens * 1.15);
    }

    const waveN = Math.min(waveform.length, this.timeBytes.length);
    let rms = 0;
    for (let i = 0; i < waveN; i++) {
      const v = ((this.timeBytes[i] ?? 128) - 128) / 128;
      waveform[i] = v;
      rms += v * v;
    }
    rms = Math.sqrt(rms / waveN);

    const bassEnd = Math.max(4, Math.floor(usable * 0.06));
    const midEnd = Math.floor(usable * 0.32);
    let bass = 0;
    let mid = 0;
    let treble = 0;
    for (let i = 1; i < bassEnd; i++) bass += bins[i] ?? 0;
    for (let i = bassEnd; i < midEnd; i++) mid += bins[i] ?? 0;
    for (let i = midEnd; i < usable; i++) treble += bins[i] ?? 0;
    bass = Math.min(1, (bass / bassEnd / 255) * sens * 1.2);
    mid = Math.min(1, (mid / (midEnd - bassEnd) / 255) * sens);
    treble = Math.min(1, (treble / (usable - midEnd) / 255) * sens);

    return { bass, mid, treble, rms };
  }

  idleSpectrum(bars: Float32Array, waveform: Float32Array, time: number) {
    for (let i = 0; i < bars.length; i++) {
      const n = i / bars.length;
      const wave =
        0.5 +
        0.5 * Math.sin(time * 0.55 + n * 7.2) * Math.sin(time * 0.21 + n * 3.4);
      bars[i] = (0.1 + 0.12 * wave) * Math.exp(-n * 1.15);
    }
    for (let i = 0; i < waveform.length; i++) {
      const t = i / waveform.length;
      waveform[i] =
        Math.sin(t * Math.PI * 4 + time * 1.4) * 0.18 +
        Math.sin(t * Math.PI * 9 + time * 0.7) * 0.06;
    }
  }

  stop() {
    this.disconnectSources();
    this.source = "idle";
    this.fileName = null;
    this.pending = false;
    this.emit();
  }
}

export const audioEngine = new AudioEngine();

if (typeof window !== "undefined") {
  (window as unknown as { __aether?: AudioEngine }).__aether = audioEngine;
}
