export type VizMode = "bars" | "halo" | "wave" | "orbit";
export type AudioSource = "idle" | "mic" | "file" | "demo";

export type RGB = readonly [number, number, number];

export type VizTheme = {
  id: string;
  name: string;
  from: RGB;
  to: RGB;
  glow: RGB;
  core: RGB;
  swatch: string;
};

export const BAR_COUNT = 80;
export const MODES: { id: VizMode; label: string }[] = [
  { id: "bars", label: "Rise" },
  { id: "halo", label: "Halo" },
  { id: "wave", label: "Tide" },
  { id: "orbit", label: "Orbit" },
];
