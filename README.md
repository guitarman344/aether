# Aether

Realtime music visualizer for the microphone, an uploaded track, or a built-in pulse.

Visualizzatore musicale in tempo reale: microfono, file audio, o un pulse interno. Quattro scene, cinque palette, controlli che spariscono da soli.

![Aether halo visualizer](docs/preview.png)

Drop a track, tap **Play a pulse**, or open the mic. The canvas listens through the Web Audio API and paints frequency data as bars, a circular halo, a tide, or orbiting particles.

## Features

- **Pulse** — a built-in loop so you can see it move without a file
- **Open track** — MP3, WAV, M4A, OGG, FLAC, plus drag-and-drop
- **Microphone** — live input (needs browser permission)
- **Four modes** — Rise, Halo, Tide, Orbit
- **Five themes** — Porcelain, Glacier, Ember, Moss, Dusk
- **Sensitivity & volume** — live sliders
- **Fullscreen** — chrome hides while you listen

## Keyboard

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `F` | Fullscreen |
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
