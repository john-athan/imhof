// Elevation along a line, from the same terrain tiles the map draws (and through the same cache).
import { load } from "./tiles";
import { SRC } from "../../shared/sources";
import { lengths, pointAt, type Pt } from "../../shared/geo";
const Z = 12, SIZE = 512, tiles = new Map<string, Promise<Uint8ClampedArray | null>>();
function tile(x: number, y: number): Promise<Uint8ClampedArray | null> {
  const k = `${x}/${y}`; let t = tiles.get(k);
  if (!t) { if (tiles.size > 24) tiles.clear(); tiles.set(k, (t = (async () => { const b = await load(SRC.dem.replace("{z}", String(Z)).replace("{x}", String(x)).replace("{y}", String(y)), new AbortController().signal); if (!b.byteLength) return null; const bmp = await createImageBitmap(new Blob([b]), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), c = new OffscreenCanvas(SIZE, SIZE), g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(bmp, 0, 0, SIZE, SIZE); return g.getImageData(0, 0, SIZE, SIZE).data; })())); t.catch(() => tiles.delete(k)); }
  return t;
}
export async function heights(line: Pt[]): Promise<[number, number][]> {
  const len = lengths(line), total = len[len.length - 1], n = Math.min(220, Math.max(20, Math.round(total / 30))), out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const m = total * i / n, { at } = pointAt(line, len, m), fx = (at[0] + 180) / 360 * 2 ** Z, fy = (1 - Math.asinh(Math.tan(at[1] * Math.PI / 180)) / Math.PI) / 2 * 2 ** Z, d = await tile(Math.floor(fx), Math.floor(fy)); if (!d) continue;
    const px = Math.min(SIZE - 1, Math.floor((fx % 1) * SIZE)), py = Math.min(SIZE - 1, Math.floor((fy % 1) * SIZE)), q = (py * SIZE + px) * 4; out.push([m, d[q] * 256 + d[q + 1] + d[q + 2] / 256 - 32768]);
  }
  return out;
}
