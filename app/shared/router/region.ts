// An open region file: finds and decodes cells, keeps the ones in use.
import { cellKey, decodeGeo, decodeTopo, In, MAGIC, Z0, Z1, type Cell, type CellEntry, type Geo, type Head } from "./format";
import { t } from "../i18n";

export type Source = { size: number; read(at: number, len: number): Uint8Array };

export class Region {
  head: Head; private names: string[] | null = null; private cells = new Map<CellEntry, Cell>(); private geos = new Map<CellEntry, Geo>();
  private byKey: [Map<number, CellEntry>, Map<number, CellEntry>]; private by1: CellEntry[]; private byHalf: CellEntry[]; level0Half = 0;
  bans = new Map<number, { to: number; only: boolean; bike: boolean }[]>();
  constructor(private src: Source) {
    const f = src.read(src.size - 24, 24), v = new DataView(f.buffer, f.byteOffset, 24), td = new TextDecoder();
    if (td.decode(f.subarray(16)) !== MAGIC) throw new Error(t("notRouteFile"));
    const tail = v.getFloat64(0, true), hl = v.getUint32(8, true), il = v.getUint32(12, true);
    this.head = JSON.parse(td.decode(src.read(tail, hl))); const r = new In(src.read(tail + hl, il)); let pos = 16, h = 0;
    const list = (): CellEntry[] => Array.from({ length: r.u() }, () => { const key = r.u(), vBase = r.u(), own = r.u(), half = r.u(), topoLen = r.u(), geoLen = r.u(), e = { key, vBase, own, hBase: h, half, topo: pos, topoLen, geo: pos + topoLen, geoLen }; pos += topoLen + geoLen; h += half; return e; });
    this.head.cells0 = list(); this.level0Half = h; this.head.cells1 = list();
    this.byKey = [new Map(this.head.cells0.map(c => [c.key, c])), new Map(this.head.cells1.map(c => [c.key, c]))];
    this.by1 = this.head.cells1.filter(c => c.own > 0); this.byHalf = [...this.head.cells0, ...this.head.cells1];
    const b = src.read(this.head.bans[0], this.head.bans[1]), bi = new Int32Array(b.slice().buffer);
    for (let i = 0; i < bi.length; i += 4) { const x = { to: bi[i + 1], only: !!(bi[i + 2] & 1), bike: !!(bi[i + 2] & 2) }, a = this.bans.get(bi[i]); if (a) a.push(x); else this.bans.set(bi[i], [x]); }
  }
  cell(e: CellEntry, level: 0 | 1): Cell { let c = this.cells.get(e); if (!c) this.cells.set(e, (c = decodeTopo(this.src.read(e.topo, e.topoLen), e, level, this.head.attrs))); return c; }
  at(lon: number, lat: number, level: 0 | 1): Cell | null { const e = this.byKey[level].get(cellKey(lon, lat, level ? Z1 : Z0)); return e ? this.cell(e, level) : null; }
  byTile(x: number, y: number, level: 0 | 1): Cell | null { const e = this.byKey[level].get(x * 2 ** (level ? Z1 : Z0) + y); return e ? this.cell(e, level) : null; }
  private search(l: CellEntry[], v: number, of: (c: CellEntry) => number): CellEntry { let lo = 0, hi = l.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (of(l[m]) <= v) lo = m; else hi = m - 1; } return l[lo]; }
  /** The cell that owns a vertex (has its position). */
  owner(v: number): Cell { return v < this.head.vertices0 ? this.cell(this.search(this.head.cells0, v, c => c.vBase), 0) : this.cell(this.search(this.by1, v, c => c.vBase), 1); }
  /** The cell of a half-edge, by its global number. */
  ofHalf(h: number): Cell { const l0 = h < this.level0Half, e = this.search(this.byHalf, h, c => c.hBase); return this.cell(e, l0 ? 0 : 1); }
  geo(c: Cell): Geo { let g = this.geos.get(c.e); if (!g) this.geos.set(c.e, (g = decodeGeo(this.src.read(c.e.geo, c.e.geoLen), c))); return g; }
  name(i: number): string { this.names ??= new TextDecoder().decode(this.src.read(this.head.names[0], this.head.names[1])).split("\n"); return this.names[i] ?? ""; }
  /** Where vertex v sits among a cell's vertices, or -1. */
  static local(c: Cell, v: number): number {
    const i = v - c.e.vBase; if (c.own && i >= 0 && i < c.own) return i;
    let lo = 0, hi = c.guests.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1, g = c.guests[m]; if (g === v) return c.own + m; if (g < v) lo = m + 1; else hi = m - 1; } return -1;
  }
  trim(keep = 400) { if (this.cells.size > keep) { this.cells.clear(); this.geos.clear(); } }
}
