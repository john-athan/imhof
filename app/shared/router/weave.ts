// A road network out of the map tiles, for when neither the route server nor a region file can help. Tiles hold roads as
// drawn lines, cut at the tile's edge and without a word about where they meet, so the lines are knotted together again:
// where an end touches another road, where two roads of the same level cross, and where a road goes on in the next tile.
// It knows no turn restrictions, no gates and no trail grades.
import { readTile } from "../tile";
import { attrOf, type Tags } from "./tags";
import { Grow, pack } from "./pack";
import { Region } from "./region";
import { CAR_B, CAR_F, classOf, speedOf } from "./format";

export type Tile = { z: number; x: number; y: number; b: Uint8Array };
/** What the tile says about a road, in the words of OpenStreetMap. */
export function tagsOf(q: Record<string, any>): Tags | null {
  const c = String(q.class ?? ""), HIGH: Record<string, string> = { minor: "unclassified", service: "service", track: "track", busway: "busway", pier: "footway" };
  if (/_construction$/.test(c) || ["rail", "transit", "aerialway", "raceway", "bus_guideway"].includes(c)) return null; const t: Tags = {};
  if (c === "ferry") t.route = "ferry"; else t.highway = c === "path" ? (["platform", "corridor"].includes(q.subclass) ? "footway" : q.subclass ?? "path") : (HIGH[c] ?? c) + (q.ramp && ["motorway", "trunk", "primary", "secondary", "tertiary"].includes(c) ? "_link" : "");
  for (const k of ["foot", "bicycle", "access", "service"]) if (q[k] !== undefined) t[k] = String(q[k]);
  if (q.oneway === 1) t.oneway = "yes"; else if (q.oneway === -1) t.oneway = "-1"; if (q.toll) t.toll = "yes"; if (q.brunnel === "tunnel") t.tunnel = "yes"; if (q.expressway && c !== "motorway") t.motorroad = "yes";
  if (q.surface) t.surface = q.surface === "paved" ? "paved" : c === "path" || c === "track" ? "ground" : "compacted"; if (q.mtb_scale !== undefined) t["mtb:scale"] = String(q.mtb_scale); return t;
}
const TOWN = 9, CITY = 16; // corners in 400 m by 400 m
const NEAR = 2.6; // units of the tile grid: 60 cm at zoom 14, 2.4 m at 12
/** Clips a line to the tile; it can fall into several pieces. */
function clip(l: [number, number][], n: number): [number, number][][] {
  const out: [number, number][][] = []; let cur: [number, number][] = [];
  for (let i = 1; i < l.length; i++) {
    const [ax, ay] = l[i - 1], [bx, by] = l[i], dx = bx - ax, dy = by - ay; let s = 0, e = 1; for (const [p, q] of [[-dx, ax], [dx, n - ax], [-dy, ay], [dy, n - ay]]) { if (p === 0) { if (q < 0) s = 2; } else { const r = q / p; if (p < 0) s = Math.max(s, r); else e = Math.min(e, r); } }
    if (s > e) { if (cur.length > 1) out.push(cur); cur = []; continue; }
    if (!cur.length) cur.push([Math.round(ax + s * dx), Math.round(ay + s * dy)]); cur.push([Math.round(ax + e * dx), Math.round(ay + e * dy)]); if (e < 1) { if (cur.length > 1) out.push(cur); cur = []; }
  }
  if (cur.length > 1) out.push(cur); return out;
}
export function weave(tiles: Tile[], title = ""): Region | null {
  if (!tiles.length) return null; const z = tiles[0].z, X = Math.min(...tiles.map(t => t.x)), Y = Math.min(...tiles.map(t => t.y)), wide = Math.max(...tiles.map(t => t.x)) - X + 1, high = Math.max(...tiles.map(t => t.y)) - Y + 1; let ext = 4096;
  /* ---- lines on one grid ---- */
  const px = new Grow(new Int32Array(1 << 16)), py = new Grow(new Int32Array(1 << 16)), wayAt: number[] = [], attr: number[] = [], level: number[] = [], names: string[] = [""], byName = new Map<string, number>([["", 0]]), called = new Map<number, number[]>(), key = (x: number, y: number) => x * 67108864 + y;
  for (const t of tiles) {
    let L; try { L = readTile(t.b, n => n === "transportation" || n === "transportation_name"); } catch { continue; } const ox = (t.x - X), oy = (t.y - Y);
    for (const f of L.transportation?.features ?? []) {
      if (f.type !== 2) continue; const tags = tagsOf(f.props), a = tags && attrOf(tags); if (a === null) continue; ext = L.transportation.extent; const lv = (Number(f.props.layer ?? 0) + 8) * 4 + (f.props.brunnel === "bridge" ? 1 : f.props.brunnel === "tunnel" ? 2 : 0);
      for (const part of f.parts) for (const l of clip(part, ext)) { wayAt.push(px.n); attr.push(a); level.push(lv); let lx = -1, ly = -1; for (const [x, y] of l) { const gx = ox * ext + x, gy = oy * ext + y; if (gx === lx && gy === ly) continue; px.push(lx = gx); py.push(ly = gy); } if (px.n - wayAt[wayAt.length - 1] < 2) { px.n = py.n = wayAt.pop()!; attr.pop(); level.pop(); } }
    }
    for (const f of L.transportation_name?.features ?? []) { const q = f.props, n = [q.name ?? "", q.ref ?? ""].join("\t").replace(/\t+$/, ""); if (!n) continue; let i = byName.get(n); if (i === undefined) { byName.set(n, (i = names.length)); names.push(n); } for (const l of f.parts) for (const [x, y] of l) { const k = key(ox * ext + x, oy * ext + y), a = called.get(k); if (!a) called.set(k, [i]); else if (!a.includes(i)) a.push(i); } }
  }
  const W = attr.length; if (!W) return null; wayAt.push(px.n); const P = px.n;
  /* ---- segments by square ---- */
  const S = 128, cw = Math.ceil(wide * ext / S) + 1, ch = Math.ceil(high * ext / S) + 1, count = new Int32Array(cw * ch + 1), wayOf = new Int32Array(P); for (let w = 0; w < W; w++) for (let i = wayAt[w]; i < wayAt[w + 1]; i++) wayOf[i] = w;
  const squares = (i: number, f: (c: number) => void) => { const x0 = Math.min(px.a[i], px.a[i + 1]), x1 = Math.max(px.a[i], px.a[i + 1]), y0 = Math.min(py.a[i], py.a[i + 1]), y1 = Math.max(py.a[i], py.a[i + 1]), dx = px.a[i + 1] - px.a[i], dy = py.a[i + 1] - py.a[i], l = Math.hypot(dx, dy) || 1; for (let cx = (x0 - 3) / S | 0; cx <= ((x1 + 3) / S | 0); cx++) for (let cy = (y0 - 3) / S | 0; cy <= ((y1 + 3) / S | 0); cy++) { const mx = (cx + .5) * S - px.a[i], my = (cy + .5) * S - py.a[i]; if (Math.abs(mx * dy - my * dx) / l < S * .75 + 3) f(cy * cw + cx); } };
  const isSeg = (i: number) => i + 1 < P && wayOf[i] === wayOf[i + 1]; for (let i = 0; i < P; i++) if (isSeg(i)) squares(i, c => count[c + 1]++); for (let c = 0; c < cw * ch; c++) count[c + 1] += count[c]; const list = new Int32Array(count[cw * ch]), fill = count.slice(); for (let i = 0; i < P; i++) if (isSeg(i)) squares(i, c => { list[fill[c]++] = i; });
  /* ---- knots: same point, an end on a road, two roads crossing ---- */
  const nodeX = new Grow(new Int32Array(P)), nodeY = new Grow(new Int32Array(P)), known = new Map<number, number>(), node = (x: number, y: number) => { const k = key(x, y); let n = known.get(k); if (n === undefined) { known.set(k, (n = nodeX.n)); nodeX.push(x); nodeY.push(y); } return n; };
  const mine = new Int32Array(P); for (let i = 0; i < P; i++) mine[i] = node(px.a[i], py.a[i]);
  const parent: number[] = []; const root = (n: number): number => { let r = n; while (parent[r] !== undefined) r = parent[r]; return r; }, extra = new Map<number, { t: number; n: number }[]>(), on = (i: number, t: number, n: number) => { const a = extra.get(i); if (a) a.push({ t, n }); else extra.set(i, [{ t, n }]); };
  const used = new Uint8Array(nodeX.n); for (let i = 0; i < P; i++) used[mine[i]] = Math.min(3, used[mine[i]] + 1);
  for (let w = 0; w < W; w++) for (const e of [wayAt[w], wayAt[w + 1] - 1]) {
    if (used[mine[e]] > 1) continue; const x = px.a[e], y = py.a[e], c = (y / S | 0) * cw + (x / S | 0); let best = NEAR, at = -1, pos = 0;
    for (let k = count[c]; k < count[c + 1]; k++) { const i = list[k]; if (wayOf[i] === w && Math.abs(i - e) < 3) continue; const dx = px.a[i + 1] - px.a[i], dy = py.a[i + 1] - py.a[i], q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((x - px.a[i]) * dx + (y - py.a[i]) * dy) / q)) : 0, d = Math.hypot(px.a[i] + t * dx - x, py.a[i] + t * dy - y); if (d < best) { best = d; at = i; pos = t; } }
    if (at < 0) continue; const len = Math.hypot(px.a[at + 1] - px.a[at], py.a[at + 1] - py.a[at]);
    if (pos * len < NEAR || (1 - pos) * len < NEAR) { const a = root(mine[e]), b = root(mine[pos * len < NEAR ? at : at + 1]); if (a !== b) parent[a] = b; } else on(at, pos, mine[e]);
  }
  for (let c = 0; c < cw * ch; c++) for (let k = count[c]; k < count[c + 1]; k++) for (let m = k + 1; m < count[c + 1]; m++) {
    const i = list[k], j = list[m]; if (wayOf[i] === wayOf[j] || level[wayOf[i]] !== level[wayOf[j]]) continue; const ax = px.a[i], ay = py.a[i], bx = px.a[i + 1] - ax, by = py.a[i + 1] - ay, cx = px.a[j], cy = py.a[j], dx = px.a[j + 1] - cx, dy = py.a[j + 1] - cy, q = bx * dy - by * dx; if (!q) continue;
    const s = ((cx - ax) * dy - (cy - ay) * dx) / q, t = ((cx - ax) * by - (cy - ay) * bx) / q; if (s <= 0 || s >= 1 || t <= 0 || t >= 1) continue; const x = Math.round(ax + s * bx), y = Math.round(ay + s * by); if ((y / S | 0) * cw + (x / S | 0) !== c) continue; const n = node(x, y); on(i, s, n); on(j, t, n);
  }
  /* ---- as nodes and ways ---- */
  const at = new Grow(new Int32Array(P + 1024)), ways: number[] = [], attrs: number[] = [], wayName: number[] = [];
  for (let w = 0; w < W; w++) {
    const start = at.n, votes = new Map<number, number>(); let prev = -1; const put = (n: number) => { n = root(n); if (n !== prev) at.push(prev = n); };
    for (let i = wayAt[w]; i < wayAt[w + 1]; i++) { put(mine[i]); for (const v of called.get(key(px.a[i], py.a[i])) ?? []) votes.set(v, (votes.get(v) ?? 0) + 1); if (i + 1 < wayAt[w + 1]) for (const x of (extra.get(i) ?? []).sort((a, b) => a.t - b.t)) put(x.n); }
    if (at.n - start < 2) { at.n = start; continue; } let name = 0, most = Math.min(2, wayAt[w + 1] - wayAt[w]) - 1; for (const [v, n] of votes) if (n > most) { most = n; name = v; } ways.push(start); attrs.push(attr[w]); wayName.push(name);
  }
  ways.push(at.n); const N = nodeX.n, uses = new Uint8Array(N), lat = new Int32Array(N), lon = new Int32Array(N), n = 2 ** z * ext; for (let i = 0; i < at.n; i++) uses[at.a[i]] = Math.min(3, uses[at.a[i]] + 1);
  for (let i = 0; i < N; i++) { lon[i] = Math.round(((X * ext + nodeX.a[i]) / n * 360 - 180) * 1e6); lat[i] = Math.round(Math.atan(Math.sinh(Math.PI * (1 - 2 * (Y * ext + nodeY.a[i]) / n))) * 180 / Math.PI * 1e6); }
  /* ---- towns: no tile says 50 or where the lights are, but many corners close together do ---- */
  const flag = new Uint8Array(N), scale = Math.cos((lat[0] ?? 0) / 1e6 * Math.PI / 180) * 40075017 / n, side = Math.max(1, Math.round(400 / scale)), blocks = new Map<number, number>(), block = (v: number) => key(nodeX.a[v] / side | 0, nodeY.a[v] / side | 0), main = new Uint8Array(N), corner = new Uint8Array(N), driven = (a: number) => (a & (CAR_F | CAR_B)) !== 0 && classOf(a) !== 8;
  for (let w = 0; w < attrs.length; w++) if (driven(attrs[w])) for (let i = ways[w]; i < ways[w + 1]; i++) { const v = at.a[i], c = classOf(attrs[w]), end = i === ways[w] || i === ways[w + 1] - 1; corner[v] = Math.min(9, corner[v] + (end ? 1 : 2)); if (c > 0 && c < 5) main[v] = Math.min(9, main[v] + (end ? 1 : 2)); }
  for (let v = 0; v < N; v++) if (corner[v] > 2) blocks.set(block(v), (blocks.get(block(v)) ?? 0) + 1);
  const near = (v: number) => blocks.get(block(v)) ?? 0;
  for (let v = 0; v < N; v++) if (main[v] > 2 && near(v) >= TOWN) flag[v] = 8;
  for (let w = 0; w < attrs.length; w++) { const a = attrs[w], c = classOf(a); if (c === 0 || !driven(a) || speedOf(a)) continue; const k = near(at.a[(ways[w] + ways[w + 1] - 1) >> 1]); if (k >= TOWN) attrs[w] = a | (k >= CITY ? (c < 5 ? 7 : 5) : c < 5 ? 9 : 6) << 19; }
  let b = new Uint8Array(1 << 18), end = 0; const write = (p: Uint8Array, o: number) => { if (o + p.length > b.length) { const c = new Uint8Array(Math.max(b.length * 2, o + p.length)); c.set(b); b = c; } b.set(p, o); end = Math.max(end, o + p.length); };
  pack({ name: title, box: [-180, -85, 180, 85], names, lat, lon, uses, flag, at: at.a.subarray(0, at.n), wayAt: ways, wayAttr: attrs, wayName, bans: [] }, write);
  return new Region({ size: end, read: (o, l) => b.slice(o, o + l) });
}
