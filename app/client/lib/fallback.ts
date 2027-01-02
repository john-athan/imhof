// Who answers when a service does not. Places come from Photon, else from the register of the map tiles; roads from the
// route server, else from a region file, else from the lines the map draws. Tiles come from saved areas and from what was
// looked at before, and from the tile server when there is a net: it is another service than the one that is down.
import * as P from "../../shared/places";
import * as H from "../../shared/hike";
import { along, type Spot } from "../../shared/tile";
import { dist, type Pt } from "../../shared/geo";
import { whereabouts as asked } from "../../shared/point";
import { load, tileTemplate } from "../map/tiles";
import { keyOf } from "../map/tiles-math";
import { ask, covers } from "./routing";

/* ---- a service that failed is left alone for a minute ---- */
type Service = "places" | "routes" | "names";
const until: Partial<Record<Service, number>> = {};
export const resting = (w: Service) => (until[w] ?? 0) > performance.now();
export const rest = (w: Service) => { until[w] = performance.now() + 60000; };
export const rested = (w: Service) => { delete until[w]; };
/** Asks a service, unless it rests or there is no net. Null when it gave no answer. */
export async function service<T>(w: Service, signal: AbortSignal | undefined, f: (s: AbortSignal) => Promise<T>, patience = 8000): Promise<T | null> {
  if (!navigator.onLine || resting(w)) return null; const slow = AbortSignal.timeout(patience);
  try { const x = await f(signal ? AbortSignal.any([signal, slow]) : slow); rested(w); return x; } catch (e: any) { signal?.throwIfAborted(); if (!/^4(?!29)\d\d$/.test(e.message)) rest(w); return null; } // a 400 is about the question, not the service
}

/* ---- tiles ---- */
let template: Promise<string> | null = null;
const address = async (t: Spot) => (await (template ??= tileTemplate())).replace(/^c:\/\//, "").replace("{z}", String(t.z)).replace("{x}", String(t.x)).replace("{y}", String(t.y));
type Got = Spot & { key: string; b: Uint8Array };
async function tiles(list: Spot[], signal?: AbortSignal): Promise<(Got | null)[]> {
  const out: (Got | null)[] = list.map(() => null), slow = AbortSignal.timeout(20000), s = signal ? AbortSignal.any([signal, slow]) : slow; let i = 0, failed = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (i < list.length && !s.aborted) { const k = i++; if (failed > 12 && navigator.onLine) return; try { const u = await address(list[k]), b = await load(u, s); out[k] = { ...list[k], key: keyOf(u), b: new Uint8Array(b) }; failed = 0; } catch { failed++; } } }));
  signal?.throwIfAborted(); return out;
}

/* ---- places ---- */
const inside = new Set<string>();
/** Makes sure the worker has read these tiles; the keys of those it could get. */
async function read(list: Spot[], signal?: AbortSignal): Promise<string[]> {
  if (inside.size > 700) { inside.clear(); await ask({ kind: "forget" }); }
  const keys = await Promise.all(list.map(async t => keyOf(await address(t)))), fresh = list.filter((_, i) => !inside.has(keys[i])), got = (await tiles(fresh, signal)).filter((t): t is Got => !!t);
  if (got.length) await ask({ kind: "sheets", tiles: got }, undefined, got.map(t => t.b.buffer as ArrayBuffer)); got.forEach(t => inside.add(t.key)); return keys.filter(k => inside.has(k));
}
/** Wide around for towns and summits, close by for streets and shops. */
const pages = (at: Pt, near: number): Spot[] => [...along([at], 900000, 6).slice(0, 9), ...along([at], 28000, 10).slice(0, 9), ...along([at], 9000, 12).slice(0, 9), ...along([at], near, 14).slice(0, navigator.onLine ? 25 : 121)];
export type Told = { list: P.Place[]; map: boolean };
export async function search(q: string, near: Pt, zoom: number, signal?: AbortSignal): Promise<Told> {
  const at: Pt = [near[0], near[1]], c = P.coordinates(q); if (c) return { list: [P.atPoint(c)], map: false };
  const got = await service("places", signal, s => P.search(q, at, zoom, s), 6000); if (got) return { list: got, map: false };
  const keys = await read(pages(at, navigator.onLine ? 3500 : 9000), signal); if (!keys.length) throw new Error("no map"); const list = await ask({ kind: "find", q, near: at, keys }); signal?.throwIfAborted(); return { list, map: true };
}
/** `wide`: as far as asked, for the hikes; else what is close by is enough. */
export async function ofKind(tags: string[], at: Pt, km: number, signal?: AbortSignal, wide = false): Promise<Told> {
  const p: Pt = [at[0], at[1]], got = await service("places", signal, s => P.category(tags, p, km, s)); if (got) return { list: got, map: false };
  const keys = await read([...along([p], km * 1000, 14).slice(0, wide || !navigator.onLine ? 200 : 49), ...along([p], 9000, 12)], signal); if (!keys.length) throw new Error("no map");
  const list = await ask({ kind: "kind", tags, at: p, km, keys }); signal?.throwIfAborted(); return { list, map: true };
}
async function addressOf(at: Pt, signal?: AbortSignal): Promise<{ name: string; address: string } | null> { try { return await ask({ kind: "address", at, keys: await read([...along([at], 150, 14), ...along([at], 6000, 12)], signal) }); } catch { signal?.throwIfAborted(); return null; } }
export async function nearest(at: Pt, signal?: AbortSignal): Promise<P.Place> {
  const p: Pt = [at[0], at[1]]; let lost = false;
  const f = ((u: any, i: any) => fetch(u, { ...i, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(6000)]) : AbortSignal.timeout(6000) }).then(r => { if (!r.ok) lost = true; return r; }, e => { lost = true; throw e; })) as typeof fetch;
  if (navigator.onLine && !resting("places")) { const x = await P.nearest(p, f); signal?.throwIfAborted(); if (!lost) return x; rest("places"); }
  const a = await addressOf(p, signal), plain = P.atPoint(p); return a ? { ...plain, name: a.name, address: a.address || plain.address } : plain;
}
export async function whereabouts(at: Pt, signal?: AbortSignal): Promise<{ way: string; area: string } | null> {
  const got = await service("names", signal, s => asked(at, s)); if (got) return got; const a = await addressOf(at, signal); return a && (a.address ? { way: a.name, area: a.address } : { way: "", area: a.name });
}

/* ---- what was once learned about a place stays ---- */
const KEPT = "imhof-kept"; let store: Promise<Cache | null> | null = null;
/** A fetch for things that hardly change: the net first, else the answer of last time. */
export const kept = (async (u: any, i?: RequestInit) => {
  const c = await (store ??= caches.open(KEPT).catch(() => null)), k = String(u);
  try { const r = await fetch(u, i); if (r.ok) c?.put(k, r.clone()).then(async () => { const l = await c.keys(); if (l.length > 400) await Promise.all(l.slice(0, 100).map(x => c.delete(x))); }).catch(() => {}); else { const old = await c?.match(k); if (old) return old; } return r; } catch (e) { const old = await c?.match(k); if (old) return old; throw e; }
}) as typeof fetch;

/* ---- roads ---- */
type Net = { net: number; z: number; keys: Set<string>; whole: boolean }; const nets: Net[] = []; let count = 0;
const LIMIT = 120, WALK = 280, id = (t: Spot) => `${t.z}/${t.x}/${t.y}`;
/** Inside a region file a place may lie in a field; that it is inside at all has been checked. */
export const REGION = 600;
/** How far from a road a place may lie: coarse tiles leave the small roads out. */
export const slack = (z: number) => (z > 12 ? 300 : z > 11 ? 1200 : 5000);
/** A road network around these points, at the finest scale from `z` down that stays small enough and is on the phone. */
export async function mapNet(points: Pt[], mode: "auto" | "bicycle" | "pedestrian", z = 14, signal?: AbortSignal, extra = 0): Promise<Net | null> {
  let far = 0; for (const a of points) far = Math.max(far, dist(points[0], a)); const wide = Math.max(mode === "pedestrian" ? 1200 : 2500, Math.min(25000, far * .22), extra);
  for (; z > 7; z--) {
    const list = along(points, wide, z); if (!list.length || list.length > (mode === "pedestrian" ? WALK : LIMIT)) continue;
    const had = nets.find(n => n.z === z && list.every(t => n.keys.has(id(t)))); if (had) { // the worker keeps its own count and drops networks, or all of them when it crashed: ask before relying on one
      const there = await ask({ kind: "has", net: had.net }); signal?.throwIfAborted(); const i = nets.indexOf(had); if (i >= 0) nets.splice(i, 1); if (there) { nets.push(had); return had; }
    }
    const got = await tiles(list, signal), ends = points.every(p => { const e = along([p], 0, z)[0], i = list.findIndex(t => id(t) === id(e)); return i >= 0 && !!got[i]?.b.length; }); if (!ends) continue;
    const have = got.filter((t): t is Got => !!t && t.b.length > 0); if (have.reduce((a, t) => a + t.b.length, 0) > 18e6 && z > 11) continue;
    const net = ++count; if (!(await ask({ kind: "weave", net, tiles: have }, undefined, have.map(t => t.b.buffer as ArrayBuffer)))) continue; signal?.throwIfAborted();
    const n: Net = { net, z, keys: new Set(list.map(id)), whole: got.every(Boolean) }; if (n.whole) nets.push(n); if (nets.length > 4) nets.shift(); return n;
  }
  return null;
}
/** The region if it holds all of the places, else a network of the map. */
async function here(points: Pt[], mode: "auto" | "pedestrian", signal?: AbortSignal): Promise<{ net?: number; map: boolean; far?: number } | null> { if (await covers(points)) return { map: false, far: REGION }; const n = await mapNet(points, mode, 14, signal); return n && { net: n.net, map: true, far: slack(n.z) }; }
const plain = (l: Pt[]) => l.map(p => [p[0], p[1]] as Pt);
export async function driveTimes(from: Pt, to: Pt[], signal?: AbortSignal): Promise<({ time: number; length: number } | null)[] | null> { const h = await here(plain([from, ...to]), "auto", signal); return h && (await ask({ kind: "table", net: h.net, from: plain([from]), to: plain(to), mode: "auto", avoid: {}, far: h.far }))[0]; }
export async function trailNear(at: Pt[], hard: number, signal?: AbortSignal): Promise<number[] | null> { const h = await here(plain(at), "pedestrian", signal); return h && ask({ kind: "near", net: h.net, at: plain(at), hard }); }
export async function trails(at: Pt[], hard: number, signal?: AbortSignal): Promise<H.Ways | null> {
  const h = await here(plain(at), "pedestrian", signal); if (!h) return null; const m: ({ length: number } | null)[][] = await ask({ kind: "table", net: h.net, from: plain(at), to: plain(at), mode: "pedestrian", avoid: { hard }, far: h.far }), k = (a: Pt, b: Pt) => `${a}/${b}`, all = new Map<string, number>();
  at.forEach((a, i) => at.forEach((b, n) => { const d = m[i][n]; if (d) all.set(k(a, b), d.length); })); return (a, b) => all.get(k(a, b)) ?? null;
}
/** The trail grade is only known from a region file: the map draws a path the same whether it is T1 or T5. */
export async function groundOf(stops: Pt[], hard: number, signal?: AbortSignal): Promise<{ path: number; paved: number; sac: number | null } | null> { const h = await here(plain(stops), "pedestrian", signal), g = h && (await ask({ kind: "ground", net: h.net, line: plain(stops), hard })); return g && { ...g, sac: h!.map ? null : g.sac }; }
