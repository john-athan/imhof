// Builds a region file from OSM extracts: bun tools/graph/build.ts <out> <name> <w,s,e,n> <extract.osm.pbf>...
import { writeFileSync, openSync, writeSync, closeSync } from "node:fs";
import { readPbf } from "./pbf";
import { attrOf, barrierOf, nameOf } from "./tags";
import { BIKE_B, BIKE_F, CAR_B, CAR_F, CLASS, classOf, cellKey, encodeTopo, FOOT, ISLE_BIKE, ISLE_CAR, ISLE_WALK, MAGIC, Out, reversed, Z0, Z1, type CellEntry, type Head } from "../../shared/router/format";

const [out, name, boxText, ...files] = process.argv.slice(2), box = boxText.split(",").map(Number) as [number, number, number, number];
const t0 = performance.now(), say = (m: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(1).padStart(6)} s  ${m}`);
class Grow<T extends Float64Array | Int32Array | Uint32Array> { n = 0; constructor(public a: T) {} push(v: number) { if (this.n === this.a.length) { const c = new (this.a.constructor as any)(this.a.length * 2); c.set(this.a); this.a = c; } this.a[this.n++] = v; } }

/* ---- 1: ways and turn restrictions ---- */
const refs = new Grow(new Float64Array(1 << 25)), wayAt = new Grow(new Int32Array(1 << 21)), wayAttr = new Grow(new Int32Array(1 << 21)), wayName = new Grow(new Int32Array(1 << 21)), wayId = new Grow(new Float64Array(1 << 21));
const names = new Map<string, number>([["", 0]]), seen = new Set<number>(); type Ban = { from: number; via: number; to: number; only: boolean; bike: boolean }; const bans: Ban[] = [];
let viaWays = 0;
files.forEach((f, fi) => { readPbf(f, {
  way(id, r, n, tags, has) {
    if (n < 2 || (!has("highway") && !has("route")) || (fi > 0 && seen.has(id))) return; const t = tags(), a = attrOf(t); if (a === null) return; if (files.length > 1) seen.add(id);
    const nm = nameOf(t); let ni = names.get(nm); if (ni === undefined) names.set(nm, (ni = names.size));
    wayAt.push(refs.n); wayAttr.push(a); wayName.push(ni); wayId.push(id); for (let i = 0; i < n; i++) refs.push(r[i]);
  },
  relation(id, t, m) {
    const kind = t.restriction ?? t["restriction:motorcar"] ?? t["restriction:motor_vehicle"]; if (!kind || t["restriction:conditional"] && !t.restriction) return;
    const via = m.find(x => x.role === "via"), from = m.filter(x => x.role === "from" && x.type === 1), to = m.filter(x => x.role === "to" && x.type === 1); if (!via || via.type !== 0) { if (via) viaWays++; return; }
    if (/^no_(entry|exit)/.test(kind) && from.length !== 1 && to.length !== 1) return;
    for (const a of from) for (const b of to) bans.push({ from: a.ref, via: via.ref, to: b.ref, only: kind.startsWith("only_"), bike: !(t.except ?? "").includes("bicycle") && !t["restriction:motorcar"] });
  } }); say(`${f.split("/").pop()}: ${wayAttr.n} ways, ${refs.n} refs, ${bans.length} bans (${viaWays} over a way left out)`); });
wayAt.push(refs.n); seen.clear();

/* ---- 2: the nodes those ways use ---- */
const sorted = refs.a.slice(0, refs.n).sort(); let N = 0; const uses = new Uint8Array(sorted.length);
for (let i = 0; i < sorted.length;) { let j = i + 1; while (j < sorted.length && sorted[j] === sorted[i]) j++; sorted[N] = sorted[i]; uses[N++] = Math.min(3, j - i); i = j; }
const ids = sorted.subarray(0, N), lat = new Int32Array(N).fill(0x7fffffff), lon = new Int32Array(N), flag = new Uint8Array(N); // flag: 1-4 barrier, 8 signal, 16 vertex
const find = (id: number): number => { let lo = 0, hi = N - 1; while (lo <= hi) { const m = (lo + hi) >> 1, v = ids[m]; if (v === id) return m; if (v < id) lo = m + 1; else hi = m - 1; } return -1; };
for (const f of files) { let p = 0; readPbf(f, { node(id, la, lo, tags) {
  while (p < N && ids[p] < id) p++; if (p >= N || ids[p] !== id) { if (p > 0 && p < N && ids[p] > id && ids[p - 1] < id) return; p = 0; const q = find(id); if (q < 0) return; p = q; }
  lat[p] = Math.round(la / 10); lon[p] = Math.round(lo / 10);
  if (tags) { const t = tags(); let x = barrierOf(t); if (t.highway === "traffic_signals" || t.crossing === "traffic_signals" && t.highway === "crossing") x |= 8; flag[p] |= x; }
} }); say(`${N} nodes placed from ${f.split("/").pop()}`); }
const inside = (i: number) => lat[i] !== 0x7fffffff && lon[i] >= box[0] * 1e6 && lon[i] <= box[2] * 1e6 && lat[i] >= box[1] * 1e6 && lat[i] <= box[3] * 1e6;

/* ---- 3: vertices and edges ---- */
const W = wayAttr.n, at = new Int32Array(refs.n);
for (let i = 0; i < refs.n; i++) at[i] = find(refs.a[i]);
for (let w = 0; w < W; w++) { const a = wayAt.a[w], b = wayAt.a[w + 1] - 1; flag[at[a]] |= 16; flag[at[b]] |= 16; }
for (let i = 0; i < N; i++) if (uses[i] > 1 || flag[i] & 7) flag[i] |= 16;
const eA = new Grow(new Int32Array(1 << 22)), eB = new Grow(new Int32Array(1 << 22)), eLen = new Grow(new Int32Array(1 << 22)), eAttr = new Grow(new Int32Array(1 << 22)), eName = new Grow(new Int32Array(1 << 22)), eS = new Grow(new Int32Array(1 << 22)), eE = new Grow(new Int32Array(1 << 22)), eWay = new Grow(new Float64Array(1 << 22));
const R = Math.PI / 180e6; const metres = (i: number, j: number) => { const x = (lon[j] - lon[i]) * R * Math.cos((lat[i] + lat[j]) / 2 * R), y = (lat[j] - lat[i]) * R; return Math.sqrt(x * x + y * y) * 6371008.8; };
for (let w = 0; w < W; w++) {
  let s = -1, len = 0, sig = 0; const end = wayAt.a[w + 1];
  for (let i = wayAt.a[w]; i < end; i++) {
    const n = at[i]; if (!inside(n)) { s = -1; continue; } // a road that leaves the region ends at its border
    if (s < 0) { s = i; len = 0; sig = 0; flag[n] |= 16; continue; }
    len += metres(at[i - 1], n); if (flag[n] & 8) sig++;
    const last = i + 1 < end && !inside(at[i + 1]);
    if (flag[n] & 16 || last) { flag[n] |= 16; if (at[s] !== n || i - s > 1) { eA.push(at[s]); eB.push(n); eLen.push(Math.max(1, Math.round(len * 10))); eAttr.push(wayAttr.a[w] | (Math.min(3, sig) << 26)); eName.push(wayName.a[w]); eS.push(s); eE.push(i); eWay.push(wayId.a[w]); } s = i; len = 0; sig = 0; }
  }
}
const E = eA.n; say(`${E} edges`);

/* ---- 4: islands: a road counts only if one can get to it from everywhere and away from it to everywhere, per mode ---- */
{
  const starts = new Int32Array(N + 1), other = new Int32Array(E * 2); for (let e = 0; e < E; e++) { starts[eA.a[e] + 1]++; starts[eB.a[e] + 1]++; } for (let i = 0; i < N; i++) starts[i + 1] += starts[i];
  const p = starts.slice(); for (let e = 0; e < E; e++) { other[p[eA.a[e]]++] = e * 2; other[p[eB.a[e]]++] = e * 2 + 1; }
  for (const [fwd, bwd, bit, block, label] of [[CAR_F, CAR_B, ISLE_CAR, 5, "cars"], [BIKE_F, BIKE_B, ISLE_BIKE, 6, "bicycles"], [FOOT, FOOT, ISLE_WALK, 4, "walkers"]] as const) {
    const reach = (seed: number, out: boolean): Uint8Array => { const hit = new Uint8Array(N), todo = [seed]; hit[seed] = 1; while (todo.length) { const v = todo.pop()!; if (flag[v] & block) continue; for (let k = starts[v]; k < starts[v + 1]; k++) { const e = other[k] >> 1, rev = other[k] & 1; if (!(eAttr.a[e] & (rev === (out ? 0 : 1) ? fwd : bwd))) continue; const w = rev ? eA.a[e] : eB.a[e]; if (!hit[w]) { hit[w] = 1; todo.push(w); } } } return hit; };
    let main: Uint8Array | null = null, most = 0; // a few seeds: one may stand on an island itself
    for (let s = 1; s <= 5 && most < E / 12; s++) { let e = Math.floor(E * s / 6); while (e < E - 1 && (eAttr.a[e] & (fwd | bwd)) !== (fwd | bwd)) e++; const f = reach(eA.a[e], true), g = reach(eA.a[e], false); let n = 0; for (let i = 0; i < N; i++) { f[i] &= g[i]; n += f[i]; } if (n > most) { most = n; main = f; } }
    let k = 0; for (let e = 0; e < E; e++) { const x = eAttr.a[e]; if (!(x & (fwd | bwd))) continue; const a = main![eA.a[e]] && !(flag[eA.a[e]] & block), b = main![eB.a[e]] && !(flag[eB.a[e]] & block), both = (x & fwd) && (x & bwd); if (!(a && b) && !(both && (a || b))) { eAttr.a[e] |= bit; k++; } }
    say(`${k} stretches out of reach for ${label}`);
  }
}

/* ---- 5: numbering: main roads first, each level by cell and then along a Z curve ---- */
const mainRoad = (a: number) => (a & (CAR_F | CAR_B)) !== 0 && (classOf(a) <= CLASS.indexOf("tertiary") || classOf(a) === CLASS.indexOf("ferry"));
const level = new Uint8Array(N).fill(255); for (let e = 0; e < E; e++) { const l = mainRoad(eAttr.a[e]) ? 0 : 1; for (const v of [eA.a[e], eB.a[e]]) if (level[v] > l) level[v] = l; }
const verts: number[] = []; for (let i = 0; i < N; i++) if (level[i] < 2) verts.push(i);
const spread = (v: number) => { let r = 0; for (let i = 0; i < 16; i++) r += ((v >> i) & 1) * 4 ** i; return r; }; // 32 bits, as a float
const order = new Float64Array(N), cell = new Float64Array(N);
for (const v of verts) { const z = level[v] === 0 ? Z0 : Z1, fx = ((lon[v] / 1e6 + 180) / 360 * 2 ** z) % 1, fy = ((lat[v] / 1e6 + 90) * 2 ** z / 180) % 1; cell[v] = cellKey(lon[v], lat[v], z); order[v] = spread(Math.floor(fx * 65535)) * 2 + spread(Math.floor(fy * 65535)); }
verts.sort((a, b) => level[a] - level[b] || cell[a] - cell[b] || order[a] - order[b]);
const gid = new Int32Array(N).fill(-1); verts.forEach((v, i) => (gid[v] = i)); const V = verts.length, V0 = verts.filter(v => level[v] === 0).length;
say(`${V} vertices, ${V0} on main roads`);

/* ---- 6: cells ---- */
const attrIdx = new Map<number, number>(), attrs: number[] = [], count = new Map<number, number>();
for (let e = 0; e < E; e++) for (const a of [eAttr.a[e], reversed(eAttr.a[e])]) count.set(a, (count.get(a) ?? 0) + 1);
[...count].sort((a, b) => b[1] - a[1]).forEach(([a]) => { attrIdx.set(a, attrs.length); attrs.push(a); });
const deg = [new Int32Array(V + 1), new Int32Array(V + 1)]; for (let e = 0; e < E; e++) { const l = mainRoad(eAttr.a[e]) ? 0 : 1; deg[l][gid[eA.a[e]] + 1]++; deg[l][gid[eB.a[e]] + 1]++; }
const adj = deg.map(d => { for (let i = 0; i < V; i++) d[i + 1] += d[i]; return new Int32Array(d[V]); }), fill = deg.map(d => d.slice());
for (let e = 0; e < E; e++) { const l = mainRoad(eAttr.a[e]) ? 0 : 1; adj[l][fill[l][gid[eA.a[e]]]++] = e * 2; adj[l][fill[l][gid[eB.a[e]]]++] = e * 2 + 1; }
const fd = openSync(out, "w"); let pos = 16; const halfId = new Int32Array(E * 2); let hNext = 0, topoBytes = 0, geoBytes = 0;
const put = (b: Uint8Array) => { writeSync(fd, b, 0, b.length, pos); pos += b.length; };
// geometry is written a tenth of a microdegree off at most: one unit is 11 cm
function writeLevel(l: 0 | 1): CellEntry[] {
  const own = new Map<number, number[]>(), guests = new Map<number, number[]>(), z = l === 0 ? Z0 : Z1;
  for (let i = l === 0 ? 0 : V0; i < (l === 0 ? V0 : V); i++) { const k = cell[verts[i]]; const a = own.get(k); if (a) a.push(i); else own.set(k, [i]); }
  if (l === 1) for (let i = 0; i < V0; i++) if (deg[1][i + 1] > deg[1][i]) { const k = cellKey(lon[verts[i]], lat[verts[i]], Z1); const a = guests.get(k); if (a) a.push(i); else guests.set(k, [i]); }
  const list: CellEntry[] = [];
  for (const k of [...new Set([...own.keys(), ...guests.keys()])].sort((a, b) => (own.get(a)?.[0] ?? 1e15) - (own.get(b)?.[0] ?? 1e15) || a - b)) {
    const o = own.get(k) ?? [], g = guests.get(k) ?? [], all = [...o, ...g], hBase = hNext, src = { lon: o.map(i => lon[verts[i]]), lat: o.map(i => lat[verts[i]]), block: o.map(i => flag[verts[i]] & 7), guests: g, vBase: o[0] ?? 0, adj: [] as { to: number; len: number; attr: number }[][] }, geo = new Out();
    for (const i of all) {
      const here: { to: number; len: number; attr: number }[] = [];
      for (let p = deg[l][i]; p < deg[l][i + 1]; p++) {
        const d = adj[l][p], e = d >> 1, rev = d & 1, to = gid[rev ? eA.a[e] : eB.a[e]]; halfId[d] = hNext++;
        here.push({ to, len: eLen.a[e], attr: attrIdx.get(rev ? reversed(eAttr.a[e]) : eAttr.a[e])! });
        if (to < i) continue;
        geo.u(eName.a[e]); const s = eS.a[e], t = eE.a[e]; geo.u(t - s - 1); let x = 0, y = 0;
        for (let q = 1; q < t - s; q++) { const n = at[rev ? t - q : s + q]; geo.z(lon[n] - x); geo.z(lat[n] - y); x = lon[n]; y = lat[n]; }
      }
      src.adj.push(here);
    }
    const topo = encodeTopo(src), gb = geo.done(), entry = { key: k, vBase: src.vBase, own: o.length, hBase, half: hNext - hBase, topo: pos, topoLen: topo.length, geo: pos + topo.length, geoLen: gb.length };
    put(topo); put(gb); topoBytes += topo.length; geoBytes += gb.length; list.push(entry);
  }
  return list;
}
const cells0 = writeLevel(0), cells1 = writeLevel(1);
say(`level 0: ${cells0.length} cells, level 1: ${cells1.length} cells, ${hNext} half-edges`);

/* ---- 7: names and turn bans ---- */
const nm = new TextEncoder().encode([...names.keys()].join("\n")); const namesAt: [number, number] = [pos, nm.length]; put(nm);
const byWay = new Map<number, number[]>(); const wanted = new Set(bans.flatMap(b => [b.from, b.to])); for (let e = 0; e < E; e++) if (wanted.has(eWay.a[e])) { const a = byWay.get(eWay.a[e]); if (a) a.push(e); else byWay.set(eWay.a[e], [e]); }
const bo: number[] = []; let lost = 0;
for (const b of bans) {
  const v = find(b.via); if (v < 0) { lost++; continue; }
  const into = (byWay.get(b.from) ?? []).flatMap(e => (eB.a[e] === v ? [e * 2] : eA.a[e] === v ? [e * 2 + 1] : [])), outof = (byWay.get(b.to) ?? []).flatMap(e => (eA.a[e] === v ? [e * 2] : eB.a[e] === v ? [e * 2 + 1] : []));
  if (!into.length || !outof.length) { lost++; continue; }
  for (const i of into) for (const o of outof) bo.push(halfId[i], halfId[o], (b.only ? 1 : 0) | (b.bike ? 2 : 0), gid[v]);
}
const bb = new Uint8Array(Int32Array.from(bo).buffer), bansAt: [number, number] = [pos, bb.length]; put(bb);
const head: Head = { name, built: new Date().toISOString().slice(0, 10), box, vertices0: V0, cells0, cells1, attrs, names: namesAt, bans: bansAt, credit: "© OpenStreetMap contributors, ODbL" };
const hb = new TextEncoder().encode(JSON.stringify({ ...head, cells0: undefined, cells1: undefined })), idx = new Out();
for (const l of [cells0, cells1]) { idx.u(l.length); let h = 0; for (const c of l) { idx.u(c.key); idx.u(c.vBase); idx.u(c.own); idx.u(c.half); idx.u(c.topoLen); idx.u(c.geoLen); } }
const ib = idx.done(), tail = pos; put(hb); put(ib);
const first = new Uint8Array(16), dv = new DataView(first.buffer); first.set(new TextEncoder().encode(MAGIC)); dv.setUint32(8, 0); dv.setUint32(12, 0); writeSync(fd, first, 0, 16, 0);
const foot = new Uint8Array(24), fv = new DataView(foot.buffer); fv.setFloat64(0, tail, true); fv.setUint32(8, hb.length, true); fv.setUint32(12, ib.length, true); foot.set(new TextEncoder().encode(MAGIC), 16); put(foot); closeSync(fd);
say(`${(pos / 1e6).toFixed(1)} MB: roads ${(topoBytes / 1e6).toFixed(1)}, shapes ${(geoBytes / 1e6).toFixed(1)}, names ${(nm.length / 1e6).toFixed(1)} (${names.size}), ${bo.length / 4} bans (${lost} lost), ${attrs.length} kinds of road`);
