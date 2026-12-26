// The Moon: how it stands in the sky, and its picture cut into map tiles. The picture is the mosaic of the wide angle
// camera of the Lunar Reconnaissance Orbiter, 100 m to the pixel, in degrees from 0 to 360 east.
import { SIDE, type Cog } from "./cog";
import { over, type Sun } from "./sun";
const R = Math.PI / 180;
/** The app carries the tiles down to here; closer ones are cut from the mosaic on the server of the USGS. */
export const CARRIED = 3, DEEPEST = 8;
export type Phase = { lit: number; waxing: boolean };

/** How much of the disc is lit, 0 to 1 (Meeus, Astronomical Algorithms, chapter 48, good to about one hundredth). */
export function phase(date: Date): Phase {
  const T = (date.getTime() / 86400000 + 2440587.5 - 2451545) / 36525;
  const D = (297.8501921 + 445267.1114034 * T) * R, M = (357.5291092 + 35999.0502909 * T) * R, m = (134.9633964 + 477198.8675055 * T) * R;
  const toward = 6.289 * Math.sin(m) - 2.1 * Math.sin(M) + 1.274 * Math.sin(2 * D - m) + .658 * Math.sin(2 * D) + .214 * Math.sin(2 * m) + .11 * Math.sin(D);
  const e = D + toward * R; return { lit: (1 - Math.cos(e)) / 2, waxing: Math.sin(e) > 0 };
}
/** Where the Moon stands, seen from the ground: the short series of the Astronomical Almanac, good to about a third of a degree.
 *  It is so near that a place on the surface sees it up to one degree lower than the middle of the Earth would. */
export function moon(date: Date, lat: number, lon: number): Sun {
  const d = date.getTime() / 86400000 + 2440587.5 - 2451545, T = d / 36525, S = (a: number, b: number) => Math.sin((a + b * T) * R);
  const l = (218.32 + 481267.881 * T + 6.29 * S(135, 477198.87) - 1.27 * S(259.3, -413335.36) + .66 * S(235.7, 890534.22) + .21 * S(269.9, 954397.74) - .19 * S(357.5, 35999.05) - .11 * S(186.5, 966404.03)) * R;
  const b = (5.13 * S(93.3, 483202.02) + .28 * S(228.2, 960400.89) - .28 * S(318.3, 6003.15) - .17 * S(217.6, -407332.21)) * R, e = (23.439 - .0130042 * T) * R;
  const p = over(Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)), Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)), d, lat, lon);
  return { ...p, altitude: p.altitude - (.9508 + .0518 * Math.cos((135 + 477198.87 * T) * R)) * Math.cos(p.altitude * R) };
}
/** The dark part of a disc of radius 1 as an SVG path, north up: a growing Moon is lit from the right. */
export function dark({ lit, waxing }: Phase): string {
  const side = waxing ? 0 : 1, rx = Math.abs(1 - 2 * lit).toFixed(3);
  return `M0-1A1 1 0 0 ${side} 0 1A${rx} 1 0 0 ${lit < .5 ? side : 1 - side} 0-1Z`;
}

/** The radius of the globe on the screen: MapLibre lets it grow with the latitude, as Mercator would. */
export const globeRadius = (zoom: number, lat: number) => SIDE * 2 ** zoom / (2 * Math.PI) / Math.cos(lat * R);
/** Where the Moon hangs beside the Earth, or null while the globe leaves it no room. */
export function besideEarth(w: number, h: number, zoom: number, lat: number, size: number, from = 0): { x: number; y: number } | null {
  const x = from + (w - from) * .24, y = h * .2; return Math.hypot(x - w / 2, y - h / 2) > globeRadius(zoom, lat) + size * .75 ? { x, y } : null;
}

/** Cuts one Mercator tile out of the mosaic, grey values row by row. Tile zoom 8 meets the 89 m level of the file. */
export async function cut(cog: Cog, z: number, x: number, y: number, side = SIDE): Promise<Uint8Array> {
  const all = await cog.levels(), n = Math.max(1, Math.min(all.length - 1, DEEPEST + 1 - z)), l = all[n], world = side * 2 ** z, out = new Uint8Array(side * side);
  const xs = new Float64Array(side), ys = new Float64Array(side);
  for (let i = 0; i < side; i++) {
    xs[i] = (((x * side + i + .5) / world + .5) % 1) * l.width - .5; // Mercator begins at 180 west, the mosaic at 0
    const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y * side + i + .5) / world))) / R; ys[i] = Math.max(0, Math.min(l.height - 1.001, (90 - lat) / 180 * l.height - .5));
  }
  const wrap = (c: number) => (c + l.width) % l.width, cols = new Set<number>(), rows = new Set<number>(), tiles = new Map<number, Uint8Array>();
  for (const v of xs) { const c = Math.floor(v); cols.add(wrap(c) >> 9); cols.add(wrap(c + 1) >> 9); } for (const v of ys) { rows.add(Math.floor(v) >> 9); rows.add((Math.floor(v) + 1) >> 9); }
  await Promise.all([...rows].flatMap(r => [...cols].map(async c => { tiles.set(r * l.cols + c, await cog.tile(n, c, r)); })));
  const at = (c: number, r: number) => tiles.get((r >> 9) * l.cols + (c >> 9))![(r & 511) * SIDE + (c & 511)];
  for (let j = 0; j < side; j++) {
    const r = Math.floor(ys[j]), v = ys[j] - r;
    for (let i = 0; i < side; i++) { const c = Math.floor(xs[i]), u = xs[i] - c, a = wrap(c), b = wrap(c + 1); out[j * side + i] = (at(a, r) * (1 - u) + at(b, r) * u) * (1 - v) + (at(a, r + 1) * (1 - u) + at(b, r + 1) * u) * v + .5; }
  }
  return out;
}

/* ---- names ---- */
export type Kind = "sea" | "crater" | "height" | "landing";
export type Name = [name: string, lng: number, lat: number, km: number, kind: Kind];
/** Where people stood, by the pictures of the orbiter. */
export const APOLLO: Name[] = [["Apollo 11", 23.473, .674, 0, "landing"], ["Apollo 12", -23.422, -3.012, 0, "landing"], ["Apollo 14", -17.471, -3.645, 0, "landing"], ["Apollo 15", 3.634, 26.132, 0, "landing"], ["Apollo 16", 15.5, -8.973, 0, "landing"], ["Apollo 17", 30.772, 20.191, 0, "landing"]];
/** One row of the gazetteer of the IAU, or null for what a map of this scale leaves out: the lettered craters beside a named one. */
export function named(r: { name: string; type: string; code: string; diameter: string; center_lon: string; center_lat: string }): Name | null {
  if (r.code === "SF" || !r.name) return null; const lng = Number(r.center_lon), km = Number(r.diameter);
  const kind: Kind = ["ME", "OC", "SI", "LC", "PA", "PL"].includes(r.code) ? "sea" : r.code === "AA" ? "crater" : r.code === "ST" ? "landing" : "height"; // codes of the IAU: mare, oceanus, sinus, lacus, palus, planitia, crater, statio
  return [r.name, Math.round((lng > 180 ? lng - 360 : lng) * 1e3) / 1e3, Math.round(Number(r.center_lat) * 1e3) / 1e3, Math.round(km * 10) / 10, kind];
}
