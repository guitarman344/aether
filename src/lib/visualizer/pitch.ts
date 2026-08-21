/** Autocorrelation pitch detector tuned for singing/speaking voice. */

export function detectF0(
  samples: Float32Array,
  sampleRate: number,
  minHz: number,
  maxHz: number,
): { hz: number; clarity: number } {
  const n = samples.length;
  if (n < 64 || sampleRate <= 0) return { hz: 0, clarity: 0 };

  let rms = 0;
  for (let i = 0; i < n; i++) {
    const v = samples[i] ?? 0;
    rms += v * v;
  }
  rms = Math.sqrt(rms / n);
  if (rms < 0.018) return { hz: 0, clarity: 0 };

  const step = sampleRate > 30000 ? 2 : 1;
  const sr = sampleRate / step;
  const len = Math.floor(n / step);
  const minLag = Math.max(2, Math.floor(sr / maxHz));
  const maxLag = Math.min(Math.floor(sr / minHz), len - 4);
  if (maxLag <= minLag + 2) return { hz: 0, clarity: 0 };

  const corrs = new Float32Array(maxLag + 2);
  let peakCorr = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    const corr = corrAt(samples, step, len, lag);
    corrs[lag] = corr;
    if (corr > peakCorr) peakCorr = corr;
  }
  if (peakCorr < 0.42) return { hz: 0, clarity: 0 };

  const thresh = Math.max(0.42, peakCorr * 0.88);
  let bestLag = 0;
  let bestCorr = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    const c = corrs[lag] ?? 0;
    if (c < thresh) continue;
    const prev = corrs[lag - 1] ?? 0;
    const next = corrs[lag + 1] ?? 0;
    if (c >= prev && c >= next) {
      bestLag = lag;
      bestCorr = c;
      break;
    }
  }
  if (bestLag === 0) return { hz: 0, clarity: 0 };

  // If we locked onto a harmonic, fold down one octave when the
  // doubled period is still in-range and almost as periodic.
  const doubled = bestLag * 2;
  if (doubled <= maxLag && (corrs[doubled] ?? 0) > bestCorr + 0.02) {
    bestLag = doubled;
    bestCorr = corrs[doubled] ?? bestCorr;
  }

  const y0 = corrs[bestLag - 1] ?? 0;
  const y1 = bestCorr;
  const y2 = corrs[bestLag + 1] ?? 0;
  const denom = y0 - 2 * y1 + y2;
  const delta = denom === 0 ? 0 : (0.5 * (y0 - y2)) / denom;
  const lag = Math.max(minLag, bestLag + delta);
  const hz = sr / lag;
  if (hz < minHz * 0.92 || hz > maxHz * 1.08) return { hz: 0, clarity: 0 };
  return { hz, clarity: Math.min(1, bestCorr) };
}

function corrAt(
  samples: Float32Array,
  step: number,
  len: number,
  lag: number,
): number {
  if (lag < 1 || lag >= len - 1) return 0;
  let acc = 0;
  let n1 = 0;
  let n2 = 0;
  const count = len - lag;
  for (let i = 0; i < count; i++) {
    const a = samples[i * step] ?? 0;
    const b = samples[(i + lag) * step] ?? 0;
    acc += a * b;
    n1 += a * a;
    n2 += b * b;
  }
  return acc / (Math.sqrt(n1 * n2) + 1e-8);
}
