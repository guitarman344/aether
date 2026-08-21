import type { RGB, VizMode, VizTheme } from "./types";
import { BAR_COUNT } from "./types";

export type DrawFrame = {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dt: number;
  time: number;
  bars: Float32Array;
  peaks: Float32Array;
  waveform: Float32Array;
  bass: number;
  mid: number;
  treble: number;
  rms: number;
  theme: VizTheme;
  mode: VizMode;
  active: boolean;
};

type Burst = { x: number; y: number; r: number; life: number; max: number };

const bursts: Burst[] = [];
let haloSpin = 0;
let orbitSpin = 0;
let prevBass = 0;

function rgba(c: RGB, a = 1): string {
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function vis(v: number) {
  return Math.min(1, Math.pow(Math.max(0, v), 0.58) * 1.15);
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}


export function seedIdle(): void {
  bursts.length = 0;
  haloSpin = 0;
  orbitSpin = 0;
  prevBass = 0;
}

export function drawVisualizer(frame: DrawFrame) {
  const { ctx, width: w, height: h, dt, bass, theme, active } = frame;

  if (bass > 0.55 && bass - prevBass > 0.07) {
    bursts.push({
      x: w * 0.5,
      y: h * 0.5,
      r: Math.min(w, h) * 0.08,
      life: 1,
      max: Math.min(w, h) * (0.42 + bass * 0.25),
    });
    if (bursts.length > 6) bursts.shift();
  }
  prevBass = bass;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#070708";
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(
    w * 0.5,
    h * 0.48,
    8,
    w * 0.5,
    h * 0.48,
    Math.max(w, h) * 0.62,
  );
  const pulse = active ? 0.08 + bass * 0.22 : 0.05;
  glow.addColorStop(0, rgba(theme.glow, pulse));
  glow.addColorStop(0.38, rgba(theme.from, pulse * 0.28));
  glow.addColorStop(1, "rgba(7,7,8,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i]!;
    b.life -= dt * 0.85;
    b.r = lerp(b.r, b.max, 1 - Math.exp(-dt * 2.4));
    if (b.life <= 0) {
      bursts.splice(i, 1);
      continue;
    }
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(theme.core, b.life * 0.28);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  switch (frame.mode) {
    case "bars":
      drawBars(frame);
      break;
    case "halo":
      drawHalo(frame);
      break;
    case "wave":
      drawWave(frame);
      break;
    case "orbit":
      drawOrbit(frame);
      break;
  }

  const vignette = ctx.createRadialGradient(
    w * 0.5,
    h * 0.5,
    Math.min(w, h) * 0.28,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.72,
  );
  vignette.addColorStop(0, "rgba(7,7,8,0)");
  vignette.addColorStop(1, "rgba(7,7,8,0.55)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

function drawBars(frame: DrawFrame) {
  const { ctx, width: w, height: h, bars, peaks, theme, bass } = frame;
  const n = Math.min(BAR_COUNT, bars.length);
  const margin = w * 0.08;
  const usable = w - margin * 2;
  const gap = Math.max(1.5, usable / n * 0.22);
  const bw = Math.max(2, usable / n - gap);
  const floor = h * 0.62;
  const maxH = h * 0.42;

  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const color = mix(theme.from, theme.to, t);
    const x = margin + i * (bw + gap);
    const val = vis(bars[i] ?? 0);
    const bh = Math.max(3, val * maxH);
    const peak = vis(peaks[i] ?? 0) * maxH;

    ctx.fillStyle = rgba(color, 0.16);
    ctx.beginPath();
    roundRect(ctx, x, floor, bw, Math.min(bh * 0.55, h - floor - 8), bw * 0.45);
    ctx.fill();

    const grad = ctx.createLinearGradient(x, floor - bh, x, floor);
    grad.addColorStop(0, rgba(theme.core, 0.95));
    grad.addColorStop(0.45, rgba(color, 0.95));
    grad.addColorStop(1, rgba(theme.from, 0.55));
    ctx.fillStyle = grad;
    ctx.beginPath();
    roundRect(ctx, x, floor - bh, bw, bh, Math.min(bw * 0.5, 6));
    ctx.fill();

    ctx.fillStyle = rgba(theme.core, 0.7 + bass * 0.3);
    ctx.fillRect(x, floor - peak - 2, bw, 2);
  }
}

function drawHalo(frame: DrawFrame) {
  const { ctx, width: w, height: h, bars, waveform, theme, bass, treble, dt, time } =
    frame;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const min = Math.min(w, h);
  const inner = min * (0.155 + vis(bass) * 0.04);
  const maxLen = min * 0.34;
  const n = Math.min(BAR_COUNT, bars.length);

  haloSpin += dt * (0.08 + treble * 0.35);

  ctx.beginPath();
  ctx.arc(cx, cy, inner * 0.72, 0, Math.PI * 2);
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, inner * 0.72);
  core.addColorStop(0, rgba(theme.core, 0.55 + bass * 0.4));
  core.addColorStop(0.7, rgba(theme.glow, 0.12 + bass * 0.2));
  core.addColorStop(1, rgba(theme.glow, 0));
  ctx.fillStyle = core;
  ctx.fill();

  ctx.beginPath();
  const waveN = waveform.length;
  for (let i = 0; i <= waveN; i++) {
    const t = i / waveN;
    const a = t * Math.PI * 2 + time * 0.15;
    const amp = waveform[i % waveN] ?? 0;
    const r = inner * 0.78 + amp * min * 0.05;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = rgba(theme.to, 0.35);
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const a = t * Math.PI * 2 - Math.PI / 2 + haloSpin;
    const val = vis(bars[i] ?? 0);
    const mirrored = Math.max(val, vis(bars[n - 1 - i] ?? 0));
    const len = inner + Math.max(6, mirrored * maxLen);
    const x0 = cx + Math.cos(a) * inner;
    const y0 = cy + Math.sin(a) * inner;
    const x1 = cx + Math.cos(a) * len;
    const y1 = cy + Math.sin(a) * len;
    const color = mix(theme.from, theme.to, 0.15 + mirrored * 0.85);
    ctx.strokeStyle = rgba(color, 0.88);
    ctx.lineWidth = Math.max(2.4, (min / n) * 1.35);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, inner, 0, Math.PI * 2);
  ctx.strokeStyle = rgba(theme.core, 0.35 + bass * 0.35);
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawWave(frame: DrawFrame) {
  const { ctx, width: w, height: h, bars, waveform, theme, bass } = frame;
  const midY = h * 0.52;
  const n = Math.min(BAR_COUNT, bars.length);
  const left = w * 0.06;
  const usable = w * 0.88;

  ctx.beginPath();
  ctx.moveTo(left, midY);
  for (let i = 0; i < n; i++) {
    const x = left + (i / (n - 1)) * usable;
    const y = midY - vis(bars[i] ?? 0) * h * 0.36;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(left + usable, midY);
  ctx.closePath();
  const fill = ctx.createLinearGradient(0, midY - h * 0.32, 0, midY);
  fill.addColorStop(0, rgba(theme.from, 0.28));
  fill.addColorStop(1, rgba(theme.from, 0.02));
  ctx.fillStyle = fill;
  ctx.fill();

  const drawStroke = (width: number, alpha: number, yScale: number) => {
    ctx.beginPath();
    const wn = waveform.length;
    for (let i = 0; i < wn; i++) {
      const x = left + (i / (wn - 1)) * usable;
      const y = midY + (waveform[i] ?? 0) * h * yScale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba(theme.core, alpha);
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
  };

  drawStroke(10, 0.08 + bass * 0.08, 0.22);
  drawStroke(4, 0.35, 0.2);
  drawStroke(1.5, 0.9, 0.2);
}

function drawOrbit(frame: DrawFrame) {
  const { ctx, width: w, height: h, bars, theme, bass, mid, dt } = frame;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const min = Math.min(w, h);
  orbitSpin += dt * (0.12 + mid * 0.7);

  const rings = 5;
  for (let r = 0; r < rings; r++) {
    const radius = min * (0.1 + r * 0.07) * (1 + bass * 0.04);
    const count = 16 + r * 8;
    const speed = (r % 2 === 0 ? 1 : -1) * (0.35 + r * 0.12);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(theme.from, 0.08 + r * 0.02);
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + orbitSpin * speed;
      const band = vis(bars[Math.floor((i / count) * BAR_COUNT) % BAR_COUNT] ?? 0);
      const size = 1.6 + band * (6 + r);
      const x = cx + Math.cos(a) * radius;
      const y = cy + Math.sin(a) * radius;
      const t = r / (rings - 1);
      ctx.fillStyle = rgba(mix(theme.from, theme.to, t), 0.4 + band * 0.55);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.beginPath();
  ctx.arc(cx, cy, min * 0.045 * (1 + bass * 0.5), 0, Math.PI * 2);
  ctx.fillStyle = rgba(theme.core, 0.7);
  ctx.fill();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, Math.abs(h) / 2);
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
