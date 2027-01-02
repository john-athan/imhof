// Elevation along a line or around a point, from the same terrain tiles the map draws (and through the same cache).
import { load } from "./tiles";
import { t } from "../../shared/i18n";
import { SRC } from "../../shared/sources";
import { lengths, pointAt, type Pt } from "../../shared/geo";
import { beside, lie, type Lie } from "../../shared/point";
const Z = 12, SIZE = 512, tiles = new Map<string, Promise<Uint8ClampedArray | null>>();
function tile(x: number, y: number, z = Z): Promise<Uint8ClampedArray | null> {
  const k = `${z}/${x}/${y}`; let t = tiles.get(k);
  if (!t) { if (tiles.size > 24) tiles.clear(); tiles.set(k, (t = (async () => { const b = await load(SRC.dem.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y)), new AbortController().signal); if (!b.byteLength) return null; const bmp = await createImageBitmap(new Blob([b]), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), c = new OffscreenCanvas(SIZE, SIZE), g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(bmp, 0, 0, SIZE, SIZE); return g.getImageData(0, 0, SIZE, SIZE).data; })())); t.catch(() => tiles.delete(k)); }
  return t;
}
const spot = (at: Pt, z: number) => { const fx = (at[0] + 180) / 360 * 2 ** z, fy = (1 - Math.asinh(Math.tan(at[1] * Math.PI / 180)) / Math.PI) / 2 * 2 ** z; return { x: Math.floor(fx), y: Math.floor(fy), q: (Math.min(SIZE - 1, Math.floor((fy % 1) * SIZE)) * SIZE + Math.min(SIZE - 1, Math.floor((fx % 1) * SIZE))) * 4 }; };
const read = (d: Uint8ClampedArray, q: number) => d[q] * 256 + d[q + 1] + d[q + 2] / 256 - 32768;
/** A long way is read from coarser tiles, about sixteen of them at most. */
export async function heights(line: Pt[]): Promise<[number, number][]> {
  const len = lengths(line), total = len[len.length - 1], z = Math.max(6, Math.min(Z, Math.floor(Math.log2(430000000 / total)))), n = Math.min(220, Math.max(20, Math.round(total / 30))), out: [number, number][] = [];
  for (let i = 0; i <= n; i++) { const m = total * i / n, s = spot(pointAt(line, len, m).at, z), d = await tile(s.x, s.y, z).catch(() => { throw new Error(t(navigator.onLine ? "noTerrain" : "noMapHere")); }); if (d) out.push([m, read(d, s.q)]); }
  return out;
}
/** Height, steepness and the way the slope faces. */
export async function lieAt(at: Pt): Promise<Lie | null> {
  const cell = 40075016.7 * Math.cos(at[1] * Math.PI / 180) / 2 ** Z / SIZE, h: number[] = [];
  for (const dy of [1, 0, -1]) for (const dx of [-1, 0, 1]) { const s = spot(beside(beside(at, 0, dy * cell), 90, dx * cell), Z), d = await tile(s.x, s.y); if (!d) return null; h.push(read(d, s.q)); }
  return lie(h, cell);
}
/** The land for `far` metres around, coarser, for looking up many heights at once; and the lowest ground within 3 km. */
export async function landAround(at: Pt, far = 20000): Promise<{ ground: (p: Pt) => number | null; low: { at: Pt; e: number } | null }> {
  const z = 10, a = spot(beside(beside(at, 0, far), 270, far), z), b = spot(beside(beside(at, 180, far), 90, far), z), all = new Map<string, Uint8ClampedArray | null>(), jobs: Promise<void>[] = [];
  for (let x = a.x; x <= b.x; x++) for (let y = a.y; y <= b.y; y++) jobs.push(tile(x, y, z).then(d => { all.set(`${x}/${y}`, d); }, () => {})); await Promise.all(jobs);
  const ground = (p: Pt) => { const s = spot(p, z), d = all.get(`${s.x}/${s.y}`); return d ? read(d, s.q) : null; }; let low: { at: Pt; e: number } | null = null;
  for (let m = 0; m <= 3000; m += 200) for (let g = 0; g < 360; g += 15) { const p = beside(at, g, m), e = ground(p); if (e !== null && (!low || e < low.e)) low = { at: p, e }; }
  return { ground, low };
}
/** The land for a whole day's drive around, in few coarse tiles: enough to tell hills from plains and to guess a climb. */
export async function landFar(at: Pt, far: number): Promise<(p: Pt) => number | null> {
  const z = far > 75000 ? 8 : far > 20000 ? 9 : 10, a = spot(beside(beside(at, 0, far), 270, far), z), b = spot(beside(beside(at, 180, far), 90, far), z), all = new Map<string, Uint8ClampedArray | null>(), jobs: Promise<void>[] = [];
  for (let x = a.x; x <= b.x; x++) for (let y = a.y; y <= b.y; y++) jobs.push(tile(x, y, z).then(d => { all.set(`${x}/${y}`, d); }, () => {})); await Promise.all(jobs);
  return p => { const s = spot(p, z), d = all.get(`${s.x}/${s.y}`); return d ? read(d, s.q) : null; };
}
