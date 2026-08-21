import { useEffect, useRef } from "react";
import { BAR_COUNT } from "@/lib/visualizer/types";
import { themeById } from "@/lib/visualizer/themes";
import { audioEngine } from "@/lib/visualizer/audio-engine";
import { drawVisualizer, seedIdle } from "@/lib/visualizer/renderer";
import { DEFAULT_RATE } from "@/lib/visualizer/spectrum";
import { useVizStore } from "@/lib/visualizer/store";

export function VisualizerCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mode = useVizStore((s) => s.mode);
  const themeId = useVizStore((s) => s.themeId);
  const sensitivity = useVizStore((s) => s.sensitivity);
  const source = useVizStore((s) => s.source);

  const modeRef = useRef(mode);
  const themeRef = useRef(themeId);
  const sensRef = useRef(sensitivity);
  const sourceRef = useRef(source);
  modeRef.current = mode;
  themeRef.current = themeId;
  sensRef.current = sensitivity;
  sourceRef.current = source;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const bars = new Float32Array(BAR_COUNT);
    const smoothed = new Float32Array(BAR_COUNT);
    const peaks = new Float32Array(BAR_COUNT);
    const waveform = new Float32Array(512);
    let raf = 0;
    let last = performance.now();
    let time = 0;
    seedIdle();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    resize();

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      time += dt;
      const active = sourceRef.current !== "idle";

      let bass = 0.12;
      let mid = 0.08;
      let treble = 0.05;
      let rms = 0.08;
      let peakHz = 0;
      let peakNote = "—";
      let cents = 0;
      let sampleRate = DEFAULT_RATE;
      if (active) {
        const snap = audioEngine.sample(bars, waveform, sensRef.current);
        bass = snap.bass;
        mid = snap.mid;
        treble = snap.treble;
        rms = snap.rms;
        peakHz = snap.peakHz;
        peakNote = snap.peakNote;
        cents = snap.cents;
        sampleRate = snap.sampleRate;
        if (sourceRef.current !== "mic" && rms < 0.02 && bass < 0.05) {
          const idleBars = new Float32Array(BAR_COUNT);
          const idleWave = new Float32Array(waveform.length);
          audioEngine.idleSpectrum(idleBars, idleWave, time);
          for (let i = 0; i < BAR_COUNT; i++) {
            bars[i] = Math.max(bars[i] ?? 0, (idleBars[i] ?? 0) * 0.7);
          }
          bass = Math.max(bass, 0.08);
        }
      } else {
        audioEngine.idleSpectrum(bars, waveform, time);
        bass = bars[2] ?? 0.1;
        mid = bars[Math.floor(BAR_COUNT / 3)] ?? 0.08;
        treble = bars[Math.floor(BAR_COUNT * 0.7)] ?? 0.05;
      }

      const k = 1 - Math.exp(-10 * dt);
      for (let i = 0; i < BAR_COUNT; i++) {
        smoothed[i] = smoothed[i]! + ((bars[i] ?? 0) - smoothed[i]!) * k;
        peaks[i] = Math.max(smoothed[i]!, (peaks[i] ?? 0) - dt * 0.45);
      }

      const parent = canvas.parentElement;
      const w = parent?.clientWidth ?? canvas.clientWidth;
      const h = parent?.clientHeight ?? canvas.clientHeight;
      drawVisualizer({
        ctx,
        width: w,
        height: h,
        dt,
        time,
        bars: smoothed,
        peaks,
        waveform,
        bass,
        mid,
        treble,
        rms,
        peakHz,
        peakNote,
        cents,
        sampleRate,
        theme: themeById(themeRef.current),
        mode: modeRef.current,
        active,
      });
      canvas.dataset.active = active ? "1" : "0";
      canvas.dataset.rms = rms.toFixed(3);
      canvas.dataset.bass = bass.toFixed(3);
      canvas.dataset.peakHz = peakHz.toFixed(1);
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 size-full touch-none"
      aria-hidden
    />
  );
}
