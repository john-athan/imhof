// Builds a region file from OSM extracts: bun tools/graph/build.ts <out> <name> <w,s,e,n> <extract.osm.pbf>...
import { writeFileSync, openSync, writeSync, closeSync } from "node:fs";
import { readPbf } from "./pbf";
import { attrOf, barrierOf, nameOf } from "../../shared/router/tags";
import { Grow, pack } from "../../shared/router/pack";

const [out, name, boxText, ...files] = process.argv.slice(2), box = boxText.split(",").map(Number) as [number, number, number, number];
const t0 = performance.now(), say = (m: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(1).padStart(6)} s  ${m}`);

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

/* ---- 3: the file ---- */
const at = new Int32Array(refs.n); for (let i = 0; i < refs.n; i++) at[i] = find(refs.a[i]);
const wayOf = new Map<number, number>(), named = new Set(bans.flatMap(b => [b.from, b.to])); for (let w = 0; w < wayId.n; w++) if (named.has(wayId.a[w])) wayOf.set(wayId.a[w], w);
const fd = openSync(out, "w");
pack({ name, box, names: [...names.keys()], lat, lon, uses, flag, at, wayAt: wayAt.a.subarray(0, wayAt.n), wayAttr: wayAttr.a.subarray(0, wayAttr.n), wayName: wayName.a, bans: bans.map(b => ({ ...b, from: wayOf.get(b.from) ?? -1, to: wayOf.get(b.to) ?? -1, via: find(b.via) })) }, (b, p) => writeSync(fd, b, 0, b.length, p), say, 1 << 22);
closeSync(fd);
