// Fetches what is needed for the snow line around a point: NASA's daily snow pictures and the terrain, on the same tiles.
import { SRC } from "../../shared/sources";
import { classify, opaque, snowLine, type Seen, type Snow } from "../../shared/snow";
import { load } from "./tiles";
import type { Pt } from "../../shared/geo";

const Z = 8, N = 256, R = 45, DAYS = 8, ENOUGH = .75; // one pixel is about 400 m in the Alps, R about 19 km
const fill = (u: string, x: number, y: number) => u.replace("{z}", String(Z)).replace("{x}", String(x)).replace("{y}", String(y));
async function pixels(b: BlobPart, size: number) {
  const bmp = await createImageBitmap(new Blob([b]), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), g = new OffscreenCanvas(size, size).getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false; g.drawImage(bmp, 0, 0, size, size); bmp.close(); return g.getImageData(0, 0, size, size).data;
}
/** Today's and yesterday's pictures still fill up, so they are not taken from the store. */
async function picture(sat: string, ago: number, x: number, y: number, signal: AbortSignal) {
  const day = new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10), url = fill(SRC.snow.replace("{layer}", sat).replace("{day}", day), x, y);
  try { const b = ago > 1 ? await load(url, signal) : await fetch(url, { signal }).then(r => (r.ok ? r.arrayBuffer() : new ArrayBuffer(0))); return b.byteLength ? await pixels(opaque(new Uint8Array(b)), N) : null; } catch (e) { if (signal.aborted) throw e; return null; }
}
// These two agree to within 50 m. Not Aqua: on 2026-12-25 it had whole valleys white one day and every summit bare the
// day before. Suomi NPP sends nothing since 2026-11-03.
const SATS = ["VIIRS_NOAA21_NDSI_Snow_Cover", "VIIRS_NOAA20_NDSI_Snow_Cover"];

/** null when the clouds left too little to see, or without net. */
export async function snowAt([lon, lat]: Pt, signal: AbortSignal): Promise<Snow | null> {
  const cx = (lon + 180) / 360 * 2 ** Z * N, cy = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** Z * N;
  // the circle around the point, sorted by the tile each pixel lies on
  const tiles = new Map<string, { x: number; y: number; at: [number, number][] }>(); let n = 0;
  for (let j = Math.floor(cy) - R; j <= cy + R; j++) for (let i = Math.floor(cx) - R; i <= cx + R; i++) {
    if (Math.hypot(i - cx, j - cy) > R || j < 0 || j >= 2 ** Z * N) continue;
    const x = Math.floor(i / N), y = Math.floor(j / N), k = `${x}/${y}`; let t = tiles.get(k); if (!t) tiles.set(k, (t = { x: (x + 2 ** Z) % 2 ** Z, y, at: [] })); t.at.push([n++, (j - y * N) * N + (i - x * N)]);
  }
  const heights = new Float32Array(n).fill(NaN), seen = new Uint8Array(n), age = new Uint8Array(n), list = [...tiles.values()];
  await Promise.all(list.map(async t => {
    const b = await load(fill(SRC.dem, t.x, t.y), signal); if (!b.byteLength) return; const p = await pixels(b, N);
    for (const [i, q] of t.at) heights[i] = p[q * 4] * 256 + p[q * 4 + 1] + p[q * 4 + 2] / 256 - 32768;
  }));
  let known = 0;
  for (let ago = 0; ago < DAYS && known < n * ENOUGH; ago++) {
    const day = await Promise.all(list.flatMap(t => SATS.map(async sat => ({ at: t.at, p: await picture(sat, ago, t.x, t.y, signal) }))));
    for (const { at, p } of day) if (p) for (const [i, q] of at) if (!seen[i]) { const s = classify(p[q * 4], p[q * 4 + 1], p[q * 4 + 2]); if (s) { seen[i] = s; age[i] = ago; known++; } }
  }
  const line = snowLine(heights, seen as ArrayLike<Seen>); if (line === null) return null;
  const ages = [...age].filter((_, i) => seen[i]).sort((a, b) => a - b);
  return { line, days: ages[ages.length >> 1] };
}
