// The search: A* over directed stretches of road, so that turns can cost and can be forbidden. For cars, small roads
// count only near the ends of the trip and smaller main roads only on the way to the bigger ones, which is how people
// drive and what keeps a long trip quick.
import { allowed, cost, turn, VMAX, type Travel, type Wish } from "./cost";
import { classOf, ISLE_BIKE, ISLE_CAR, ISLE_WALK, reversed, signalsOf, tileX, tileY, Z0, Z1, type Cell } from "./format";
import { Region } from "./region";

const D = Math.PI / 180e6, EARTH = 6371008.8;
export const metres = (lon1: number, lat1: number, lon2: number, lat2: number): number => { const x = (lon2 - lon1) * D * Math.cos((lat1 + lat2) / 2 * D), y = (lat2 - lat1) * D; return Math.sqrt(x * x + y * y) * EARTH; };
export const heading = (lon1: number, lat1: number, lon2: number, lat2: number): number => Math.atan2((lon2 - lon1) * Math.cos(lat1 * D), lat2 - lat1) / Math.PI * 180;
export const bend = (a: number, b: number): number => { let d = b - a; while (d > 180) d -= 360; while (d <= -180) d += 360; return d; };

/** Where a point meets the network: a half-edge, how far along it, and the spot itself. */
export type Anchor = { cell: Cell; h: number; frac: number; lon: number; lat: number; off: number };
export type Found = { halves: number[]; cells: Cell[]; cost: number; settled: number; start: Anchor; end: Anchor };

class Heap { // (key, value) in two arrays
  k = new Float64Array(1 << 14); v = new Int32Array(1 << 14); n = 0;
  push(key: number, val: number) { if (this.n === this.k.length) { const k = new Float64Array(this.n * 2); k.set(this.k); this.k = k; const v = new Int32Array(this.n * 2); v.set(this.v); this.v = v; } let i = this.n++; const { k, v } = this; while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = key; v[i] = val; }
  pop(): number { const { k, v } = this, top = v[0], key = k[--this.n], val = v[this.n]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= this.n) break; if (c + 1 < this.n && k[c + 1] < k[c]) c++; if (k[c] >= key) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = key; v[i] = val; return top; }
}

export class Router {
  private run = 0; lastSettled = 0;
  constructor(readonly region: Region) {}

  /* ---- positions ---- */
  private ownCell: Cell | null = null;
  private owner(v: number): Cell { const c = this.ownCell; if (c && v >= c.e.vBase && v < c.e.vBase + c.own) return c; return (this.ownCell = this.region.owner(v)); }
  lonOf(v: number) { const c = this.owner(v); return c.lon[v - c.e.vBase]; }
  latOf(v: number) { const c = this.owner(v); return c.lat[v - c.e.vBase]; }
  static vertex(c: Cell, h: number): number { const i = c.origin[h]; return i < c.own ? c.e.vBase + i : c.guests[i - c.own]; }
  /** The cells in which vertex v has stretches, with its place in each. */
  spots(v: number, deep: boolean, f: (c: Cell, i: number) => void) {
    const o = this.owner(v); f(o, v - o.e.vBase);
    if (deep && o.level === 0) { const i = v - o.e.vBase, c = this.region.at(o.lon[i], o.lat[i], 1); if (c) { const k = Region.local(c, v); if (k >= 0) f(c, k); } }
  }
  /** The same stretch seen from its other end. */
  twin(c: Cell, h: number): { cell: Cell; h: number } | null {
    const me = Router.vertex(c, h), v = c.to[h], want = reversed(c.attr[h]); let out: { cell: Cell; h: number } | null = null;
    this.spots(v, true, (d, i) => { if (out || d.level !== c.level) return; for (let k = d.first[i]; k < d.first[i + 1]; k++) if (d.to[k] === me && d.len[k] === c.len[h] && d.attr[k] === want && !(d === c && k === h)) { out = { cell: d, h: k }; return; } });
    return out;
  }
  /** The shape of a half-edge, ends included: lon, lat in microdegrees. */
  shape(c: Cell, h: number): number[] {
    const u = Router.vertex(c, h), v = c.to[h], mid: number[] = [], a = [this.lonOf(u), this.latOf(u)], b = [this.lonOf(v), this.latOf(v)];
    if (v >= u) { const g = this.region.geo(c); for (let i = g.at[h]; i < g.at[h + 1]; i++) mid.push(g.pts[i]); }
    else { const t = this.twin(c, h); if (t) { const g = this.region.geo(t.cell); for (let i = g.at[t.h + 1] - 2; i >= g.at[t.h]; i -= 2) mid.push(g.pts[i], g.pts[i + 1]); } }
    return [...a, ...mid, ...b];
  }
  nameIndex(c: Cell, h: number): number { const u = Router.vertex(c, h); if (c.to[h] >= u) return this.region.geo(c).name[h]; const t = this.twin(c, h); return t ? this.region.geo(t.cell).name[t.h] : 0; }

  /* ---- from a point to the network ---- */
  anchor(lon: number, lat: number, t: Travel, toward?: number): Anchor | null {
    const isle = t === "auto" ? ISLE_CAR : t === "bicycle" ? ISLE_BIKE : ISLE_WALK; let best: Anchor | null = null, bestD = Infinity;
    const scan = (c: Cell | null, reach: number) => {
      if (!c) return; const g = this.region.geo(c), kx = Math.cos(lat * D) * D * EARTH, ky = D * EARTH, rx = reach / kx, ry = reach / ky;
      for (let h = 0; h < c.to.length; h++) {
        const u = Router.vertex(c, h); if (c.to[h] < u) continue; const a = c.attr[h]; if (a & isle || !(allowed(a, t) || allowed(reversed(a), t))) continue;
        const i = c.origin[h]; let x0: number, y0: number; if (i < c.own) { x0 = c.lon[i]; y0 = c.lat[i]; } else { x0 = this.lonOf(u); y0 = this.latOf(u); }
        if (Math.abs(x0 - lon) > rx + c.len[h] * .1 / kx || Math.abs(y0 - lat) > ry + c.len[h] * .1 / ky) continue;
        const x1 = this.lonOf(c.to[h]), y1 = this.latOf(c.to[h]), end = g.at[h + 1]; let run = 0, px = x0, py = y0, hit = -1, hx = 0, hy = 0, hd = bestD;
        for (let k = g.at[h]; k <= end; k += 2) {
          const qx = k < end ? g.pts[k] : x1, qy = k < end ? g.pts[k + 1] : y1, dx = (qx - px) * kx, dy = (qy - py) * ky, ex = (lon - px) * kx, ey = (lat - py) * ky, q = dx * dx + dy * dy, s = q ? Math.max(0, Math.min(1, (ex * dx + ey * dy) / q)) : 0, d = Math.hypot(ex - s * dx, ey - s * dy), L = Math.sqrt(q);
          if (d < hd) { hd = d; hit = run + s * L; hx = px + s * (qx - px); hy = py + s * (qy - py); if (toward !== undefined && d < 40) { const b = Math.abs(bend(heading(px, py, qx, qy), toward)); if (Math.min(b, 180 - b) > 50) hd = d; } }
          run += L; px = qx; py = qy;
        }
        if (hit >= 0) { bestD = hd; best = { cell: c, h, frac: run ? Math.min(1, hit / run) : 0, lon: hx, lat: hy, off: hd }; }
      }
    };
    for (const reach of [60, 400, 3000]) {
      const mx = reach / (D * EARTH * Math.cos(lat * D)), my = reach / (D * EARTH);
      for (const [z, l] of [[Z1, 1], [Z0, 0]] as const) for (let x = tileX(lon - mx, z) - 0; x <= tileX(lon + mx, z); x++) for (let y = tileY(lat + my, z); y <= tileY(lat - my, z); y++) scan(this.region.byTile(x, y, l), reach);
      if (best && bestD <= reach) return best;
    }
    return best;
  }

  /* ---- the search ---- */
  find(start: Anchor, end: Anchor, t: Travel, w: Wish, toward?: number, penalty?: Map<number, number>): Found | null {
    const run = ++this.run, heap = new Heap(), region = this.region, vmax = VMAX[t], car = t === "auto", blockBit = car ? 1 | 4 : t === "bicycle" ? 2 | 4 : 4;
    const sx = start.lon, sy = start.lat, ex = end.lon, ey = end.lat, span = metres(sx, sy, ex, ey), kx = Math.cos(ey * D) * D * EARTH, ky = D * EARTH;
    // how far from either end small roads still count
    const near = Math.max(9000, Math.min(14000, span * .25)), mid = Math.max(28000, Math.min(45000, span * .35));
    const label = (c: Cell) => { if (c.run[0] !== run) { c.run[0] = run; if (!c.dist[0]) { c.dist[0] = new Float64Array(c.to.length); c.from[0] = new Int32Array(c.to.length); } c.dist[0]!.fill(Infinity); } return c.dist[0]!; };
    const goal = new Map<number, number>(); // half-edge -> share of it travelled
    const endTwin = this.twin(end.cell, end.h); if (allowed(end.cell.attr[end.h], t)) goal.set(end.cell.e.hBase + end.h, end.frac); if (endTwin && allowed(endTwin.cell.attr[endTwin.h], t)) goal.set(endTwin.cell.e.hBase + endTwin.h, 1 - end.frac);
    let best = Infinity, bestPrev = -2, bestHalf = -1, settled = 0;
    const edge = (c: Cell, h: number) => { let x = cost(c.attr[h], c.len[h], t, w); if (penalty) x *= penalty.get(c.e.hBase + h) ?? 1; return x; };
    const begin = (c: Cell, h: number, frac: number) => {
      if (!allowed(c.attr[h], t)) return; const g = c.e.hBase + h, whole = edge(c, h), turnBack = toward === undefined ? 0 : (() => { const s = this.shape(c, h); let i = 0, rest = frac; const n = s.length / 2 - 1; i = Math.min(n - 1, Math.floor(rest * n)); const b = Math.abs(bend(heading(s[i * 2], s[i * 2 + 1], s[i * 2 + 2], s[i * 2 + 3]), toward)); return b > 100 ? (car ? 90 : 15) : 0; })();
      const f = goal.get(g); if (f !== undefined && f >= frac) { const x = turnBack + whole * (f - frac); if (x < best) { best = x; bestPrev = -1; bestHalf = g; } }
      const d = label(c), v = turnBack + whole * (1 - frac); if (v < d[h]) { d[h] = v; c.from[0]![h] = -1; heap.push(v + reach(c.to[h]), g); }
    };
    const reach = (v: number) => { const o = this.owner(v), i = v - o.e.vBase, dx = (o.lon[i] - ex) * kx, dy = (o.lat[i] - ey) * ky; return Math.sqrt(dx * dx + dy * dy) / vmax; };
    begin(start.cell, start.h, start.frac); const st = this.twin(start.cell, start.h); if (st) begin(st.cell, st.h, 1 - start.frac);

    let cur: Cell | null = null;
    while (heap.n > 0 && heap.k[0] < best) {
      const g = heap.pop(); if (!cur || g < cur.e.hBase || g >= cur.e.hBase + cur.e.half) cur = region.ofHalf(g);
      const c: Cell = cur, h = g - c.e.hBase, d0 = c.dist[0]![h]; if (c.from[0]![h] < -1) continue; // settled before
      const prev = c.from[0]![h], v = c.to[h], u = Router.vertex(c, h), o = this.owner(v), vi = v - o.e.vBase, vx = o.lon[vi], vy = o.lat[vi];
      c.from[0]![h] = -(prev + 3); settled++; // marks it, keeps the parent: -(p + 3)
      if (o.block[vi] & blockBit) continue;
      const ban = region.bans.get(g), only = ban?.some(b => b.only && (car || b.bike && t === "bicycle")), uo = this.owner(u), inDir = heading(uo.lon[u - uo.e.vBase], uo.lat[u - uo.e.vBase], vx, vy), aIn = c.attr[h];
      let maxClass = 99, deep = true;
      if (car) { const a = metres(vx, vy, sx, sy), b = metres(vx, vy, ex, ey), m = a < b ? a : b; if (m > near) { deep = false; maxClass = m > mid ? 2 : 4; } }
      let exits = 0;
      const look = (q: Cell, i: number) => {
        const dist = label(q), from = q.from[0]!;
        for (let k = q.first[i]; k < q.first[i + 1]; k++) {
          const a = q.attr[k]; if (!allowed(a, t)) continue; const n = q.to[k], g2 = q.e.hBase + k, back = n === u && q.len[k] === c.len[h] && q.level === c.level;
          if (back) continue; const cls = classOf(a); if (cls > maxClass && cls !== 15 && classOf(aIn) <= maxClass) continue;
          if (ban && t !== "pedestrian") { if (only) { if (!ban.some(b => b.to === g2)) continue; } else if (ban.some(b => b.to === g2 && (car || b.bike))) continue; }
          exits++; const f = goal.get(g2); if (f === undefined && from[k] < -1 && dist[k] !== Infinity) continue; // settled
          const no = this.owner(n), ni = n - no.e.vBase, nx = no.lon[ni], ny = no.lat[ni];
          const x = d0 + (t === "pedestrian" ? 0 : turn(bend(inDir, heading(vx, vy, nx, ny)), t, aIn, a, signalsOf(aIn) > 0)), whole = edge(q, k);
          if (f !== undefined && x + whole * f < best) { best = x + whole * f; bestPrev = g; bestHalf = g2; }
          const y = x + whole; if (y < dist[k]) { dist[k] = y; from[k] = g; const dx = (nx - ex) * kx, dy = (ny - ey) * ky; heap.push(y + Math.sqrt(dx * dx + dy * dy) / vmax, g2); }
        }
      };
      this.spots(v, deep || o.level === 1, look);
      if (exits === 0) { // a dead end: turning round is better than not arriving
        const b = this.twin(c, h); if (b && allowed(b.cell.attr[b.h], t)) { const dist = label(b.cell), y = d0 + (t === "pedestrian" ? 0 : 30) + edge(b.cell, b.h), g2 = b.cell.e.hBase + b.h, f = goal.get(g2); if (f !== undefined && d0 + 30 + edge(b.cell, b.h) * f < best) { best = d0 + 30 + edge(b.cell, b.h) * f; bestPrev = g; bestHalf = g2; } if (y < dist[b.h]) { dist[b.h] = y; b.cell.from[0]![b.h] = g; heap.push(y + reach(b.cell.to[b.h]), g2); } }
      }
    }
    this.lastSettled = settled;
    if (bestHalf < 0) return null;
    const halves = [bestHalf], cells: Cell[] = []; let p = bestPrev;
    while (p >= 0) { halves.push(p); const c = region.ofHalf(p), f = c.from[0]![p - c.e.hBase]; p = f <= -2 ? -f - 3 : f; }
    halves.reverse(); for (const g of halves) cells.push(region.ofHalf(g));
    return { halves, cells, cost: best, settled, start, end };
  }
}

