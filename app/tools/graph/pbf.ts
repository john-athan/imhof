// Reads OpenStreetMap extracts (.osm.pbf): only what the graph builder needs, nothing allocated per node.
import { openSync, readSync, closeSync, fstatSync } from "node:fs";
import { inflateSync } from "node:zlib";

export class Reader {
  p = 0; constructor(public b: Uint8Array, public end = b.length) {}
  varint(): number { // up to 2^53, which OSM ids stay far below
    let x = this.b[this.p++]; if (x < 128) return x; let r = x & 127, m = 128;
    do { x = this.b[this.p++]; r += (x & 127) * m; m *= 128; } while (x >= 128);
    return r;
  }
  zig(): number { const n = this.varint(); return n % 2 ? -(n + 1) / 2 : n / 2; }
  bytes(): Uint8Array { const n = this.varint(), s = this.b.subarray(this.p, this.p + n); this.p += n; return s; }
  sub(): Reader { return new Reader(this.bytes()); }
  skip(w: number) { if (w === 0) this.varint(); else if (w === 2) { const n = this.varint(); this.p += n; } else if (w === 1) this.p += 8; else this.p += 4; }
}
const text = new TextDecoder();
export type Tags = Record<string, string>;
export type Handlers = {
  way?: (id: number, refs: Float64Array, n: number, tags: () => Tags, has: (key: string) => boolean) => void;
  node?: (id: number, lat: number, lon: number, tags: (() => Tags) | null) => void; // degrees * 1e7
  relation?: (id: number, tags: Tags, members: { type: number; ref: number; role: string }[]) => void;
};

/** Calls the handlers for every primitive. Returns at once from blocks whose kind has no handler. */
export function readPbf(file: string, h: Handlers) {
  const fd = openSync(file, "r"), size = fstatSync(fd).size, head = Buffer.alloc(4); let at = 0;
  const refs = new Float64Array(1 << 16);
  while (at < size) {
    readSync(fd, head, 0, 4, at); const hl = head.readUInt32BE(0), hb = Buffer.alloc(hl); readSync(fd, hb, 0, hl, at + 4);
    let type = "", len = 0; for (const r = new Reader(hb); r.p < r.end;) { const t = r.varint(); if (t === 10) type = text.decode(r.bytes()); else if (t === 24) len = r.varint(); else r.skip(t & 7); }
    if (type === "OSMData") { const raw = Buffer.alloc(len); readSync(fd, raw, 0, len, at + 4 + hl); block(blob(raw), h, refs); }
    at += 4 + hl + len;
  }
  closeSync(fd);
}
function blob(b: Uint8Array): Uint8Array { for (const r = new Reader(b); r.p < r.end;) { const t = r.varint(); if (t === 26) return inflateSync(r.bytes()); if (t === 10) return r.bytes(); r.skip(t & 7); } throw new Error("blob without data"); }

function block(b: Uint8Array, h: Handlers, refs: Float64Array) {
  let strings: Uint8Array[] = []; const cache: (string | undefined)[] = [], groups: Reader[] = []; let gran = 100, lat0 = 0, lon0 = 0;
  for (const r = new Reader(b); r.p < r.end;) {
    const t = r.varint();
    if (t === 10) { const s = r.sub(); while (s.p < s.end) { s.varint(); strings.push(s.bytes()); } }
    else if (t === 18) groups.push(r.sub()); else if (t === 136) gran = r.varint(); else if (t === 152) lat0 = r.varint(); else if (t === 160) lon0 = r.varint(); else r.skip(t & 7);
  }
  const str = (i: number) => (cache[i] ??= text.decode(strings[i])), k = gran / 100;
  for (const g of groups) while (g.p < g.end) {
    const t = g.varint();
    if (t === 18 && h.node) dense(g.sub(), h.node, str, k, lat0 / 100, lon0 / 100);
    else if (t === 26 && h.way) way(g.sub(), h.way, str, refs);
    else if (t === 34 && h.relation) relation(g.sub(), h.relation, str);
    else g.skip(t & 7);
  }
}
function dense(r: Reader, f: NonNullable<Handlers["node"]>, str: (i: number) => string, k: number, lat0: number, lon0: number) {
  let ids!: Reader, lats!: Reader, lons!: Reader, kv: Reader | null = null;
  while (r.p < r.end) { const t = r.varint(); if (t === 10) ids = r.sub(); else if (t === 66) lats = r.sub(); else if (t === 74) lons = r.sub(); else if (t === 82) kv = r.sub(); else r.skip(t & 7); }
  let id = 0, la = 0, lo = 0;
  while (ids.p < ids.end) {
    id += ids.zig(); la += lats.zig(); lo += lons.zig(); let tags: (() => Tags) | null = null;
    if (kv && kv.p < kv.end) { const from = kv.p; let x = kv.varint(), any = false; while (x !== 0) { any = true; kv.varint(); x = kv.varint(); } if (any) { const b = kv.b; tags = () => { const q = new Reader(b); q.p = from; const o: Tags = {}; for (let i = q.varint(); i; i = q.varint()) o[str(i)] = str(q.varint()); return o; }; } }
    f(id, la * k + lat0, lo * k + lon0, tags);
  }
}
function way(r: Reader, f: NonNullable<Handlers["way"]>, str: (i: number) => string, refs: Float64Array) {
  let id = 0, ks: number[] = [], vs: number[] = [], n = 0;
  while (r.p < r.end) {
    const t = r.varint();
    if (t === 8) id = r.varint(); else if (t === 18) { const s = r.sub(); while (s.p < s.end) ks.push(s.varint()); } else if (t === 26) { const s = r.sub(); while (s.p < s.end) vs.push(s.varint()); }
    else if (t === 66) { const s = r.sub(); let x = 0; while (s.p < s.end) refs[n++] = x += s.zig(); } else r.skip(t & 7);
  }
  f(id, refs, n, () => { const o: Tags = {}; for (let i = 0; i < ks.length; i++) o[str(ks[i])] = str(vs[i]); return o; }, key => ks.some(x => str(x) === key));
}
function relation(r: Reader, f: NonNullable<Handlers["relation"]>, str: (i: number) => string) {
  let id = 0; const ks: number[] = [], vs: number[] = [], roles: number[] = [], mem: number[] = [], types: number[] = [];
  while (r.p < r.end) {
    const t = r.varint();
    if (t === 8) id = r.varint(); else if (t === 18) { const s = r.sub(); while (s.p < s.end) ks.push(s.varint()); } else if (t === 26) { const s = r.sub(); while (s.p < s.end) vs.push(s.varint()); }
    else if (t === 66) { const s = r.sub(); while (s.p < s.end) roles.push(s.varint()); } else if (t === 74) { const s = r.sub(); let x = 0; while (s.p < s.end) mem.push(x += s.zig()); } else if (t === 82) { const s = r.sub(); while (s.p < s.end) types.push(s.varint()); } else r.skip(t & 7);
  }
  if (!ks.some((x, i) => str(x) === "type" && str(vs[i]).startsWith("restriction"))) return;
  const tags: Tags = {}; for (let i = 0; i < ks.length; i++) tags[str(ks[i])] = str(vs[i]);
  f(id, tags, mem.map((ref, i) => ({ ref, type: types[i], role: str(roles[i]) })));
}
