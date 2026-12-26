import { t } from "./i18n";
// The four lights. Noon is mixed by hand; morning and evening are the same landscape seen through another air, as
// Imhof did it: the lit side warms, the shadow goes violet, the distance takes the colour of the sky. Night is its own.
import type { Light } from "./sun";

export type Palette = {
  ground: string; built: string; grass: string; wood: string; farm: string; park: string; sand: string; rock: string; ice: string; wetland: string; pitch: string; campus: string; hospital: string;
  water: string; waterLine: string; building: string; buildingEdge: string; block: string;
  road: string; roadCase: string; street: string; primary: string; primaryCase: string; motorway: string; motorwayCase: string; path: string; rail: string; tunnel: string; border: string;
  ink: string; soft: string; halo: string; waterInk: string; peakInk: string; parkInk: string; contour: string; contourInk: string;
  relief: [string, string, string, string]; // shadow NW, shadow W, light NW, light W
  sky: string; horizon: string; fog: string; castShadow: string; castOpacity: number; lamp: string; lampIntensity: number;
  space: [string, string];
  ui: { paper: string; paper2: string; ink: string; soft: string; line: string; accent: string; onAccent: string; accentSoft: string; shadow: string; good: string; bad: string };
  route: string; routeCase: string; routeAlt: string; routeAltCase: string;
};

type RGB = [number, number, number];
const hex = (c: string): RGB => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) as RGB;
const out = (c: RGB) => "#" + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
export const mix = (a: string, b: string, t: number) => { const x = hex(a), y = hex(b); return out([0, 1, 2].map(i => x[i] + (y[i] - x[i]) * t) as RGB); };
const multiply = (a: string, b: string, t: number) => { const x = hex(a), y = hex(b); return out([0, 1, 2].map(i => x[i] * (1 - t) + (x[i] * y[i] / 255) * t) as RGB); };

const mittag: Palette = {
  ground: "#eff1ec", built: "#e7e9e9", grass: "#cfe8b8", wood: "#aed5a0", farm: "#edf0de", park: "#bfe3a8", sand: "#f1e8cb", rock: "#e2dfdf", ice: "#eef6fb", wetland: "#cde4d6", pitch: "#b9dfb0", campus: "#f1eadb", hospital: "#f5e3e2",
  water: "#86c5ea", waterLine: "#66afdd", building: "#fbf8f2", buildingEdge: "#eceaec", block: "#e2dfda",
  road: "#ffffff", roadCase: "#ccd3d6", street: "#ffffff", primary: "#ffe9a3", primaryCase: "#dfc276", motorway: "#ffcd6e", motorwayCase: "#dca049", path: "#b99d78", rail: "#aeb6bc", tunnel: "#eceeec", border: "#8b7fa8",
  ink: "#20303b", soft: "#586a75", halo: "#fbfcfa", waterInk: "#2a6c9c", peakInk: "#5b4a3b", parkInk: "#3b7440", contour: "#a9825a", contourInk: "#8a6640",
  relief: ["#4a4385", "#5f6b9c", "#fff3cf", "#fffaf0"],
  sky: "#6fb0e6", horizon: "#dcebf3", fog: "#e6eef0", castShadow: "#2b3a78", castOpacity: .3, lamp: "#ffffff", lampIntensity: .2,
  space: ["#0b1a33", "#16305a"],
  ui: { paper: "#ffffff", paper2: "#f2f4f3", ink: "#17252f", soft: "#5c6d78", line: "#e0e5e6", accent: "#4a3fc4", onAccent: "#ffffff", accentSoft: "#e9e7fa", shadow: "24 34 60", good: "#1c7c47", bad: "#b3372b" },
  route: "#5546d8", routeCase: "#34299c", routeAlt: "#a9a4d9", routeAltCase: "#837db8",
};

const LAND: (keyof Palette)[] = ["ground", "built", "grass", "wood", "farm", "park", "sand", "rock", "ice", "wetland", "pitch", "campus", "hospital", "water", "waterLine", "building", "buildingEdge", "block", "road", "roadCase", "street", "primary", "primaryCase", "motorway", "motorwayCase", "tunnel", "halo"];
function air(base: Palette, tint: string, t: number, over: Partial<Palette>): Palette {
  const p: any = { ...base };
  for (const k of LAND) p[k] = multiply(base[k] as string, tint, t);
  return { ...p, ...over };
}

const morgen = air(mittag, "#ffe6e4", .5, {
  water: "#9fc3e3", waterLine: "#8db5da", relief: ["#4d5c9c", "#7383b4", "#ffe3d2", "#fff0ea"],
  sky: "#8fb6e0", horizon: "#f8d9cf", fog: "#f0dfdf", castShadow: "#333a78", castOpacity: .18, lamp: "#fff0e8", lampIntensity: .2,
});
const abend = air(mittag, "#ffe2b8", .34, {
  water: "#88b1d4", waterLine: "#769fc6", relief: ["#4c2f78", "#6d5590", "#ffd98f", "#ffe9c4"],
  sky: "#6f88c2", horizon: "#f9c58f", fog: "#f0d3b4", castShadow: "#3a2565", castOpacity: .22, lamp: "#fff3e2", lampIntensity: .24,
  ui: { ...mittag.ui, paper: "#fffdf9", paper2: "#f6f1e9", line: "#e9e2d6" },
});
const nacht: Palette = {
  ground: "#1a2432", built: "#1d2837", grass: "#1c2f33", wood: "#182c30", farm: "#1c2935", park: "#1c3434", sand: "#2b2f35", rock: "#252d3a", ice: "#2b394a", wetland: "#1a3036", pitch: "#1f3a38", campus: "#212b3a", hospital: "#2a2a3a",
  water: "#0d1a2c", waterLine: "#132640", building: "#39465a", buildingEdge: "#4a586e", block: "#263347",
  road: "#3a4960", roadCase: "#151e2b", street: "#34425a", primary: "#857351", primaryCase: "#171d29", motorway: "#b98d4b", motorwayCase: "#3b2d1c", path: "#5d6b7d", rail: "#4d5b70", tunnel: "#232e3f", border: "#8a82b8",
  ink: "#dfe7ee", soft: "#94a5b5", halo: "#131c28", waterInk: "#6f9fd0", peakInk: "#c9b9a4", parkInk: "#7fb58b", contour: "#6a6a70", contourInk: "#8c8780",
  relief: ["#060a1c", "#0a1230", "#6f86b8", "#4a5f8f"],
  sky: "#0a1226", horizon: "#24345a", fog: "#1a2538", castShadow: "#000000", castOpacity: 0, lamp: "#e4e6ee", lampIntensity: .18,
  space: ["#050a16", "#0c1830"],
  ui: { paper: "#1b2533", paper2: "#253142", ink: "#edf2f6", soft: "#9fb0bf", line: "#324053", accent: "#a79eff", onAccent: "#17123f", accentSoft: "#322f5c", shadow: "0 0 0", good: "#6fd39a", bad: "#ff8f80" },
  route: "#9a8fff", routeCase: "#4f45b5", routeAlt: "#5d5a8c", routeAltCase: "#403d68",
};

/** The Moon has one light: that of the mosaic. Its grey is as dark as the rock really is, so it is lifted and warmed a little. */
export const MOON = { space: ["#04060c", "#0a1020"], ink: "#f7f3e8", soft: "#d9d5ca", sea: "#c3d3ec", height: "#ecd9b8", landing: "#ffd27a", halo: "#10131a" };
const lift = (v: number) => 255 * Math.min(1, v / 200) ** .62;
export const MOON_TONE: RGB[] = Array.from({ length: 256 }, (_, v) => [lift(v), lift(v) * .98, lift(v) * .945].map(Math.round) as RGB);

export const PALETTES: Record<Light, Palette> = { morgen, mittag, abend, nacht };
export const lightName = (l: Light): string => t("light." + l);
