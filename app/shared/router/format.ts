// The region file: a road network cut into cells. Level 0 holds the main roads (motorway to tertiary) in coarse cells,
// level 1 everything else in fine ones. A vertex that a main road touches has its id in level 0; its small side roads
// are found in the level 1 cell of its position, where it is a guest. Shapes and names lie in a section of their own per
// cell and are read only for the finished route. Everything is varints, so a cell decodes without any library.
export const MAGIC = "IMHOFGR1", Z0 = 9, Z1 = 13;

/* ---- what is known about a road, 32 bits ---- */
export const CLASS = ["motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "track", "cycleway", "path", "footway", "pedestrian", "steps", "ferry", "road", "bridleway"] as const;
export type Class = (typeof CLASS)[number];
export const STEP_FERRY = CLASS.indexOf("ferry");
export const classOf = (a: number) => a & 31;
export const CAR_F = 1 << 5, CAR_B = 1 << 6, BIKE_F = 1 << 7, BIKE_B = 1 << 8, FOOT = 1 << 9, ROUND = 1 << 12, LINK = 1 << 13, TOLL = 1 << 14, TUNNEL = 1 << 15, DEST = 1 << 16, ISLE_CAR = 1 << 24, ISLE_WALK = 1 << 25, ISLE_BIKE = 1 << 30;
export const surfaceOf = (a: number) => (a >> 10) & 3; // 0 paved, 1 firm or unknown, 2 loose, 3 bad
export const cycleOf = (a: number) => (a >> 17) & 3; // 0 nothing, 1 lane, 2 track of its own, 3 bicycle street
export const speedOf = (a: number) => ((a >> 19) & 31) * 5; // km/h, 0 unknown
export const signalsOf = (a: number) => (a >> 26) & 3;
export const hardOf = (a: number) => (a >> 28) & 3; // hiking or riding difficulty
/** The same road seen from its other end. */
export const reversed = (a: number): number => (a & ~(CAR_F | CAR_B | BIKE_F | BIKE_B)) | (a & CAR_F ? CAR_B : 0) | (a & CAR_B ? CAR_F : 0) | (a & BIKE_F ? BIKE_B : 0) | (a & BIKE_B ? BIKE_F : 0);

/* ---- varints ---- */
export class Out {
  b = new Uint8Array(1 << 16); n = 0;
  byte(v: number) { if (this.n === this.b.length) { const c = new Uint8Array(this.b.length * 2); c.set(this.b); this.b = c; } this.b[this.n++] = v; }
  u(v: number) { while (v > 127) { this.byte((v % 128) | 128); v = Math.floor(v / 128); } this.byte(v); }
  z(v: number) { this.u(v < 0 ? -v * 2 - 1 : v * 2); }
  done() { return this.b.slice(0, this.n); }
}
export class In {
  p = 0; constructor(public b: Uint8Array) {}
  u(): number { const b = this.b; let x = b[this.p++]; if (x < 128) return x; let r = x & 127, m = 128; do { x = b[this.p++]; r += (x & 127) * m; m *= 128; } while (x >= 128); return r; }
  z(): number { const n = this.u(); return n % 2 ? -(n + 1) / 2 : n / 2; }
}

export const tileX = (lon: number, z: number) => Math.floor((lon / 1e6 + 180) / 360 * 2 ** z);
export const tileY = (lat: number, z: number) => Math.floor((1 - Math.asinh(Math.tan(lat / 1e6 * Math.PI / 180)) / Math.PI) / 2 * 2 ** z);
export const cellKey = (lon: number, lat: number, z: number) => tileX(lon, z) * 2 ** z + tileY(lat, z);

/* ---- cells ---- */
export type CellEntry = { key: number; vBase: number; own: number; hBase: number; half: number; topo: number; topoLen: number; geo: number; geoLen: number };
export type Head = { name: string; built: string; box: [number, number, number, number]; vertices0: number; cells0: CellEntry[]; cells1: CellEntry[]; attrs: number[]; names: [number, number]; bans: [number, number]; credit: string };

/** A decoded cell. Half-edges of vertex i are first[i] up to first[i + 1]; `id` maps i to the global vertex. */
export type Cell = { e: CellEntry; level: 0 | 1; own: number; n: number; guests: Int32Array; lon: Int32Array; lat: Int32Array; block: Uint8Array; first: Int32Array; to: Int32Array; len: Int32Array; attr: Int32Array; origin: Int32Array; dist: [Float64Array | null, Float64Array | null]; from: [Int32Array | null, Int32Array | null]; run: [number, number] };

export type CellSource = { lon: number[]; lat: number[]; block: number[]; guests: number[]; adj: { to: number; len: number; attr: number }[][]; vBase: number };
export function encodeTopo(c: CellSource): Uint8Array {
  const o = new Out(), own = c.lon.length; o.u(own); o.u(c.guests.length);
  let x = 0, y = 0; for (let i = 0; i < own; i++) { o.z(c.lon[i] - x); o.z(c.lat[i] - y); x = c.lon[i]; y = c.lat[i]; }
  const flagged = c.block.map((b, i) => (b ? i : -1)).filter(i => i >= 0); o.u(flagged.length); let q = 0; for (const i of flagged) { o.u(i - q); o.u(c.block[i]); q = i; }
  let g = 0; for (const v of c.guests) { o.u(v - g); g = v; }
  c.adj.forEach((list, i) => { const self = i < own ? c.vBase + i : c.guests[i - own]; o.u(list.length); for (const h of list) { o.z(h.to - self); o.u(h.len); o.u(h.attr); } });
  return o.done();
}
export function decodeTopo(b: Uint8Array, e: CellEntry, level: 0 | 1, attrs: ArrayLike<number>): Cell {
  const r = new In(b), own = r.u(), ng = r.u(), n = own + ng, lon = new Int32Array(own), lat = new Int32Array(own), block = new Uint8Array(own), guests = new Int32Array(ng);
  let x = 0, y = 0; for (let i = 0; i < own; i++) { lon[i] = x += r.z(); lat[i] = y += r.z(); }
  let q = 0; for (let k = r.u(); k > 0; k--) { q += r.u(); block[q] = r.u(); }
  let g = 0; for (let i = 0; i < ng; i++) guests[i] = g += r.u();
  const first = new Int32Array(n + 1), to = new Int32Array(e.half), len = new Int32Array(e.half), attr = new Int32Array(e.half), origin = new Int32Array(e.half); let h = 0;
  for (let i = 0; i < n; i++) { const self = i < own ? e.vBase + i : guests[i - own]; first[i] = h; for (let k = r.u(); k > 0; k--, h++) { to[h] = self + r.z(); len[h] = r.u(); attr[h] = attrs[r.u()]; origin[h] = i; } }
  first[n] = h;
  return { e, level, own, n, guests, lon, lat, block, first, to, len, attr, origin, dist: [null, null], from: [null, null], run: [0, 0] };
}
/** Shape and name of the half-edges that lead to a higher vertex id (the other direction finds its twin). */
export type Geo = { name: Int32Array; at: Int32Array; pts: Int32Array };
export function decodeGeo(b: Uint8Array, c: Cell): Geo {
  const r = new In(b), m = c.to.length, name = new Int32Array(m), at = new Int32Array(m + 1), pts: number[] = [];
  for (let h = 0; h < m; h++) {
    at[h] = pts.length; const i = c.origin[h], self = i < c.own ? c.e.vBase + i : c.guests[i - c.own]; if (c.to[h] < self) continue;
    name[h] = r.u(); let n = r.u(), x = 0, y = 0; for (; n > 0; n--) { x += r.z(); y += r.z(); pts.push(x, y); }
  }
  at[m] = pts.length; return { name, at, pts: Int32Array.from(pts) };
}
