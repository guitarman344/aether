import type { VizTheme } from "./types";

export const THEMES: VizTheme[] = [
  {
    id: "porcelain",
    name: "Porcelain",
    from: [236, 236, 240],
    to: [168, 170, 178],
    glow: [226, 228, 234],
    core: [250, 250, 252],
    swatch: "#e8e9ed",
  },
  {
    id: "glacier",
    name: "Glacier",
    from: [96, 196, 232],
    to: [210, 242, 255],
    glow: [72, 186, 228],
    core: [186, 232, 255],
    swatch: "#6ec4e8",
  },
  {
    id: "ember",
    name: "Ember",
    from: [255, 92, 58],
    to: [255, 206, 148],
    glow: [255, 86, 48],
    core: [255, 176, 120],
    swatch: "#ff5c3a",
  },
  {
    id: "moss",
    name: "Moss",
    from: [52, 196, 150],
    to: [198, 248, 220],
    glow: [46, 188, 142],
    core: [176, 240, 210],
    swatch: "#34c496",
  },
  {
    id: "dusk",
    name: "Dusk",
    from: [255, 132, 102],
    to: [176, 198, 232],
    glow: [255, 122, 92],
    core: [232, 196, 176],
    swatch: "#ff8466",
  },
];

export function themeById(id: string): VizTheme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]!;
}
