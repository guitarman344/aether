# Aether

Realtime music visualizer for the microphone, an uploaded track, or a built-in pulse.

Visualizzatore musicale in tempo reale: microfono, file audio, o un pulse interno. Quattro scene, cinque palette, test del registro vocale, finestra flottante.

![Aether halo visualizer](docs/preview.png)

Drop a track, tap **Play a pulse**, or open the mic. The canvas listens through the Web Audio API and paints frequency data as bars, a circular halo, a tide, or orbiting particles.

## Features

- **Pulse** — a built-in loop so you can see it move without a file
- **Open track** — MP3, WAV, M4A, OGG, FLAC, plus drag-and-drop
- **Microphone** — live input (needs browser permission; if the prompt never appears, open Aether in a new tab)
- **Frequency HUD** — Hz scale, peak note, bass / mid / treble meters
- **Voice test** — centered three-step exam (speak, lowest note, highest note) with a pause between each. Pick Man or Woman. The result is the **range you cover** (Basso / Baritono / Tenore, or Contralto / Mezzosoprano / Soprano), not a single winner
- **Floating window** — drag and resize, or pop out to a separate window
- **Four modes** — Rise, Halo, Tide, Orbit
- **Five themes** — Porcelain, Glacier, Ember, Moss, Dusk
- **Sensitivity & volume** — live sliders
- **Fullscreen** — chrome hides while you listen

![Voice register](docs/voice.png)

![Floating window](docs/float.png)

## Voice test

1. **Speak** — talk in a natural voice
2. **Lowest note** — hold the lowest pitch you can keep steady
3. **Highest note** — hold the highest comfortable pitch (no strain)

Each step stops on its own so the next one is not contaminated. The readout shows how much of each typical range your low-to-high span covers, plus where speaking sits.

## Keyboard

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `F` | Fullscreen |
| `W` | Floating window |
| `1`–`4` | Rise, Halo, Tide, Orbit |
| `T` | Next color theme |
| `↑` / `↓` | Sensitivity |

## Stack

React 19 · TanStack Start · Tailwind CSS v4 · Web Audio `AnalyserNode` · Canvas 2D · Zustand

No accounts. Audio stays in the browser.

## Run locally

```bash
npm install
npm run dev
```

Then open the printed local URL. `npm run build` produces a production bundle.

## License

MIT
