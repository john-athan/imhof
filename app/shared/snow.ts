// The snow line of a region, from what satellites saw. NASA draws one picture a day and satellite; in each, a pixel is
// snow, bare ground or unknown (cloud, night, water). The newest clear look at each pixel counts. The line is the
// height that best parts the bare pixels below from the white ones above.
export const enum Seen { unknown = 0, bare = 1, snow = 2 }
/** `line` in metres; -Infinity when it is white down to the lowest ground, Infinity when no snow was seen. */
export type Snow = { line: number; days: number };

/** NASA paints cloud and bare ground both transparent and tells them apart only in the palette. Without the
 *  transparency chunk a decoder gives those colours back. */
export function opaque(png: Uint8Array): Uint8Array<ArrayBuffer> {
  const v = new DataView(png.buffer, png.byteOffset, png.byteLength), keep: Uint8Array[] = [png.subarray(0, 8)]; let n = 8;
  for (let i = 8; i + 12 <= png.length;) { const len = v.getUint32(i) + 12; if (v.getUint32(i + 4) !== 0x74524e53 /* tRNS */) { keep.push(png.subarray(i, i + len)); n += len; } i += len; }
  const out = new Uint8Array(n); let at = 0; for (const k of keep) { out.set(k, at); at += k.length; } return out;
}
/** The colour table of the NDSI layers: green is 0, 240/g/b runs from 1 to 99, red is 100. From 20 on it counts as snow. */
export function classify(r: number, g: number, b: number): Seen {
  if (r === 0 && g === 255 && b === 0) return Seen.bare;
  if (r === 255 && g === 0 && b === 0) return Seen.snow;
  if (r === 240 && g >= 120 && g <= 240 && b >= 128 && b <= 147) return g === 240 && b < 147 ? Seen.bare : Seen.snow;
  return Seen.unknown;
}

const BIN = 50, MIN_PIXELS = 150, FLAT = 300;
export function snowLine(heights: ArrayLike<number>, seen: ArrayLike<Seen>): number | null {
  const bins = new Map<number, [number, number]>(), hs: number[] = []; let white = 0;
  for (let i = 0; i < heights.length; i++) {
    if (!seen[i] || !Number.isFinite(heights[i])) continue;
    const b = Math.floor(heights[i] / BIN), e = bins.get(b) ?? [0, 0]; e[seen[i] - 1]++; bins.set(b, e); hs.push(heights[i]); if (seen[i] === Seen.snow) white++;
  }
  if (hs.length < MIN_PIXELS) return null;
  hs.sort((a, b) => a - b);
  // in flat country there is no line, only snow or none
  if (hs[Math.floor(hs.length * .98)] - hs[Math.floor(hs.length * .02)] < FLAT) return white > hs.length / 2 ? -Infinity : Infinity;
  // every height counts the same, however wide the valley floor is; bins of a few pixels count less
  const list = [...bins].sort((a, b) => a[0] - b[0]).map(([b, [bare, snow]]) => { const n = bare + snow, w = Math.min(1, n / 12); return { b, bare: bare / n * w, snow: snow / n * w }; });
  let cost = list.reduce((s, x) => s + x.bare, 0), best = cost, at = 0;
  list.forEach((x, i) => { cost += x.snow - x.bare; if (cost < best - 1e-9) { best = cost; at = i + 1; } });
  return at === 0 ? -Infinity : at === list.length ? Infinity : list[at].b * BIN;
}
