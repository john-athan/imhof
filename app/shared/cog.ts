// Reads single tiles out of a cloud optimised GeoTIFF: one large file on a plain web server, of which only the needed
// bytes are fetched. Knows what the Moon's picture needs and no more: BigTIFF, one byte per pixel, LZW, tiles.
export type Get = (from: number, to: number) => Promise<ArrayBuffer>; // both ends included, as in a Range header
export type Level = { width: number; height: number; cols: number; rows: number; offsets: number; counts: number };
export const SIDE = 512;
const HEAD = 16384, STEP = 256; // bytes read for the directory; index entries read at once

const big = (v: DataView, at: number) => Number(v.getBigUint64(at, true));
/** The pictures inside the file, the full one first, then each half the size of the one before. */
export function levels(head: ArrayBuffer): Level[] {
  const v = new DataView(head), out: Level[] = [];
  if (v.getUint32(0, true) !== 0x002b4949) throw new Error("not a BigTIFF");
  for (let at = big(v, 8); at && at + 8 < v.byteLength;) {
    const n = big(v, at), tag = new Map<number, number>();
    for (let i = 0; i < n; i++) { const p = at + 8 + i * 20, type = v.getUint16(p + 2, true), many = big(v, p + 4) > 1; tag.set(v.getUint16(p, true), many || type === 16 ? big(v, p + 12) : type === 4 ? v.getUint32(p + 12, true) : v.getUint16(p + 12, true)); }
    if (tag.get(259) !== 5 || tag.get(258) !== 8 || tag.get(322) !== SIDE || tag.get(323) !== SIDE || (tag.get(317) ?? 1) !== 1) throw new Error("another kind of TIFF");
    const width = tag.get(256)!, height = tag.get(257)!;
    out.push({ width, height, cols: Math.ceil(width / SIDE), rows: Math.ceil(height / SIDE), offsets: tag.get(324)!, counts: tag.get(325)! });
    at = big(v, at + 8 + n * 20);
  }
  return out;
}

/** LZW as TIFF writes it: codes from the high bit down, one bit longer a code early. */
export function unlzw(src: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size), from = new Int32Array(4097), len = new Int32Array(4097); // a word is a stretch of what is already written
  let o = 0, bits = 0, have = 0, wide = 9, next = 258, last = -1;
  for (let i = 0; o < size;) {
    while (have < wide) { if (i >= src.length) return out; bits = ((bits & 0xffffff) << 8) | src[i++]; have += 8; }
    have -= wide; const code = (bits >>> have) & ((1 << wide) - 1);
    if (code === 257) break;
    if (code === 256) { wide = 9; next = 258; last = -1; continue; }
    const start = o;
    if (code < 256) out[o++] = code;
    else {
      if (code >= next && (code > next || last < 0)) throw new Error("broken LZW");
      const f = code === next ? last : from[code], l = code === next ? o - last + 1 : len[code]; for (let k = 0; k < l && o < size; k++) out[o++] = out[f + k];
    }
    if (last >= 0 && next < 4096) { from[next] = last; len[next] = start - last + 1; next++; }
    last = start; if (next >= (1 << wide) - 1 && wide < 12) wide++;
  }
  return out;
}

export class Cog {
  private head?: Promise<Level[]>; private kept = new Map<string, Promise<any>>();
  constructor(private get: Get, private room = 80) {}
  /** Remembers the last answers; a failed one is asked again. */
  private once<T>(key: string, make: () => Promise<T>): Promise<T> {
    const old = this.kept.get(key), p = old ?? make(); this.kept.delete(key); this.kept.set(key, p);
    if (!old) { p.catch(() => this.kept.delete(key)); if (this.kept.size > this.room) this.kept.delete(this.kept.keys().next().value!); }
    return p;
  }
  levels(): Promise<Level[]> { return (this.head ??= this.get(0, HEAD - 1).then(levels).catch(e => { this.head = undefined; throw e; })); }
  private async entry(at: number, wide: 4 | 8, i: number, all: number): Promise<number> {
    const b = Math.floor(i / STEP) * STEP, v = new DataView(await this.once(`${at}+${b}`, () => this.get(at + b * wide, at + Math.min(all, b + STEP) * wide - 1)));
    return wide === 8 ? big(v, (i - b) * 8) : v.getUint32((i - b) * 4, true);
  }
  tile(level: number, col: number, row: number): Promise<Uint8Array> {
    return this.once(`${level}/${col}/${row}`, async () => {
      const l = (await this.levels())[level], i = row * l.cols + col, all = l.cols * l.rows, [at, n] = await Promise.all([this.entry(l.offsets, 8, i, all), this.entry(l.counts, 4, i, all)]);
      return n ? unlzw(new Uint8Array(await this.get(at, at + n - 1)), SIDE * SIDE) : new Uint8Array(SIDE * SIDE);
    });
  }
}
