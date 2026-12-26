// A hike from where you are: how fast you walk, what may be walked at all, which goals are worth it, and how good the way
// turned out. Pure but for the two questions to the route server at the end, which take the fetch they use.
import { SRC } from "./sources";
import { dist, pointAt, snap, type Pt } from "./geo";
import { sun } from "./sun";
import type { Place } from "./places";
import type { Route, Tempo } from "./routes";
import type { Profile } from "./ahead";

/** `drive`: minutes one way at most, 0 to start on foot right here. `level` 0 to 3. */
export type Wish = { hours: number; level: number; drive: number };
/** km an hour on the flat, metres up and down an hour, and the hardest trail on the scale of the alpine clubs (T1 to T4).
 *  The second is the signpost's walker, a little slower on the flat. */
export const LEVELS: (Tempo & { sac: number })[] = [
  { flat: 3.5, up: 250, down: 400, sac: 1 }, { flat: 4.2, up: 330, down: 500, sac: 2 }, { flat: 5, up: 480, down: 700, sac: 3 }, { flat: 5.6, up: 650, down: 900, sac: 4 },
];
export type Hike = {
  id: string; goals: Place[]; park: Place | null; from: Pt; drive: number; km: number; route: Route; time: number; up: number; down: number; top: number;
  /** share of the way that is not walked twice; share on paths; share on tarmac; hardest trail as far as mapped, null if nobody was asked */
  loop: number; path: number; paved: number; map?: boolean; sac: number | null; sky: Air | null; score: number;
};
/** What the air and the ground at the goal are like while you are out: mm of rain, cm of snow lying, gusts in km/h, the strongest UV index. */
export type Air = { wet: number; snow: number; gusts: number; temp: number; code: number; uv?: number };

/* ---- where to look ---- */
/** As far as a car gets in that time, as the crow flies: about 60 km in an hour, less in the first minutes. */
export const reach = (minutes: number) => Math.max(8, minutes * 1.05 - 3) * 1000;
export function inside(ring: Pt[], p: Pt): boolean {
  let r = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) r = !r; }
  return r;
}
/** The point that share of the way from `a` to `b`. The server draws an hour at most, so a longer drive is measured on a smaller map. */
export const toward = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const off = (at: Pt, x: number, y: number): Pt => [at[0] + x / (111320 * Math.cos(at[1] * Math.PI / 180)), at[1] + y / 110574];
/** The climb that fills about half of the time. */
export const climbFor = (w: Wish) => w.hours * LEVELS[w.level].up * .5;
/** Middles of the areas to search: hills as high as the walker wants to climb, rather near than far, apart from each other
 *  and from those in `skip`. The same wish finds the same areas, so what is known about them need not be asked again. */
export function areas(from: Pt, w: Wish, ground: (p: Pt) => number | null, may: (p: Pt) => boolean, n: number, skip: Pt[] = []): Pt[] {
  const R = reach(w.drive), step = Math.max(5000, R / 14), want = climbFor(w), all: { at: Pt; s: number }[] = [];
  for (let x = -R; x <= R; x += step) for (let y = -R; y <= R; y += step) {
    const d = Math.hypot(x, y); if (d > R) continue; const at = off(from, x, y); if (!may(at)) continue;
    const h: number[] = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const e = ground(off(at, i * 1500, j * 1500)); if (e !== null) h.push(e); }
    if (h.length < 12) continue; h.sort((a, b) => a - b);
    all.push({ at, s: Math.min(1, (h[h.length - 2] - h[1]) / want) - .3 * d / R });
  }
  const out: Pt[] = []; for (const a of all.sort((p, q) => q.s - p.s)) { if (out.length === n) break; if ([...out, ...skip].every(o => dist(o, a.at) > Math.max(10000, step * 1.5))) out.push(a.at); }
  return out;
}

/* ---- goals and where to leave the car ---- */
export const GOALS = ["natural:peak", "tourism:alpine_hut", "tourism:wilderness_hut", "tourism:viewpoint", "waterway:waterfall", "historic:ruins", "historic:castle"];
const WORTH: Record<string, number> = { peak: .75, alpine_hut: .85, wilderness_hut: .5, viewpoint: .7, waterfall: .75, castle: .5, ruins: .45 };
/** A summit counts more the further it stands above the land around it. */
export function worth(p: Place, ground: (p: Pt) => number | null): number {
  const base = WORTH[p.value ?? ""] ?? .3; if (p.value !== "peak") return base; const e = ground(p.at); if (e === null) return base;
  let sum = 0, n = 0; for (let a = 0; a < 8; a++) { const g = ground(off(p.at, Math.cos(a * Math.PI / 4) * 1200, Math.sin(a * Math.PI / 4) * 1200)); if (g !== null) { sum += g; n++; } }
  return n ? .35 + .65 * Math.min(1, Math.max(0, e - sum / n) / 280) : base;
}
const HIKER = /wander|hik|trail|berg|alm|hütte|hutte|hut\b|bahn|wald|forst|forest|tal\b|see\b|schlucht|klamm|pass\b|sattel|joch|wood|mountain|randonn|sentier|refuge|sentiero|rifugio/i;
const TOWN = /p\s*\+\s*r|park\s*(and|&)\s*ride|tiefgarage|parkhaus|garage|kunden|mitarbeiter|besucher|schul|schule|school|klinik|krankenhaus|hospital|praxis|sparkasse|bank\b|hotel|lidl|aldi|rewe|edeka|penny|netto|norma|markt|market|store|rathaus|friedhof|kirche|bahnhof|station|sporthalle|center|centre|gmbh|werk\b|privat|private|staff|wohnmobil|gärtnerei|gasthof|restaurant|camping|golf|firma|therme|behindert|disabled|anwohner|bewohner|resident|freibad|hallenbad/i;
/** 1 for a hikers' car park, 0 for one that belongs to a shop, a school or a town. */
export const parkable = (p: Place): number => (TOWN.test(p.name) ? 0 : HIKER.test(p.name) ? 1 : .55);

/** Metres on foot between two places, null where no trail joins them. Until the server has said it: trails wind, twice the crow's way. */
export type Ways = (a: Pt, b: Pt) => number | null;
export const crow: Ways = (a, b) => dist(a, b) * 2;
export type Plan = { park: Place | null; start: Pt; goals: Place[]; guess: number; s: number };
/** Seconds from place to place, with the climb between them and a little for the ups and downs in between. */
export function guess(pts: Pt[], ground: (p: Pt) => number | null, v: Tempo, ways: Ways = crow): number {
  let s = 0; for (let i = 1; i < pts.length; i++) { const l = ways(pts[i - 1], pts[i]); if (l === null) return Infinity; const way = l / v.flat * 3.6, rise = (ground(pts[i]) ?? 0) - (ground(pts[i - 1]) ?? 0), more = l * .02, high = (Math.max(0, rise) + more) / v.up * 3600 + (Math.max(0, -rise) + more) / v.down * 3600; s += Math.max(way, high) + Math.min(way, high) / 2; }
  return s;
}
/** How well a time fits the one asked for: a little less is fine, more is not. 0 where it is out of the question. */
export const fits = (time: number, hours: number): number => { const q = time / 3600 / hours; return q > 1.1 || q < .45 ? 0 : q > 1 ? 1 - (q - 1) * 5 : q > .85 ? 1 : 1 - (.85 - q) * 1.6; };
type Start = { place: Place | null; at: Pt }; type Goal = { p: Place; w: number };
/** Every sensible pair of a start and a goal, or of two goals in a round, the most promising first. */
export function plans(starts: Start[], goals: Goal[], w: Wish, ground: (p: Pt) => number | null, ways: Ways = crow): Plan[] {
  const v = LEVELS[w.level], far = w.hours * v.flat / 2 * 1000, out: Plan[] = [];
  for (const st of starts) {
    const near = goals.filter(g => { const d = dist(st.at, g.p.at); return d > 400 && d < far; }), ok = st.place ? parkable(st.place) : 1; if (!ok) continue;
    near.forEach((g, i) => {
      const one = guess([st.at, g.p.at, st.at], ground, v, ways), f = fits(one, w.hours * 1.03); if (f) out.push({ park: st.place, start: st.at, goals: [g.p], guess: one, s: f * .8 + g.w + ok * .3 });
      for (const h of near.slice(i + 1)) {
        const a = ways(st.at, g.p.at), b = ways(st.at, h.p.at), d = ways(g.p.at, h.p.at); if (a === null || b === null || d === null || dist(g.p.at, h.p.at) < 500 || g.p.name === h.p.name) continue;
        const q = (a + b + d) / Math.max(a, b, d) - 2; // 0 for three places in a row, 1 for an even triangle
        const pair = a <= b ? [g.p, h.p] : [h.p, g.p], two = guess([st.at, ...pair.map(x => x.at), st.at], ground, v, ways), k = fits(two, w.hours * 1.03);
        if (k) out.push({ park: st.place, start: st.at, goals: pair, guess: two, s: k * .8 + Math.max(g.w, h.w) + .35 * Math.min(g.w, h.w) + ok * .3 + .5 * Math.min(1, q) });
      }
    });
  }
  return out.sort((a, b) => b.s - a.s);
}
/** For one question to the server, which answers ten places against ten: the car parks with the most in reach, and the best goals around them. */
export function shortlist(starts: Start[], goals: Goal[], w: Wish, ground: (p: Pt) => number | null): { starts: Start[]; goals: Goal[] } {
  const v = LEVELS[w.level], far = w.hours * v.flat / 3.4 * 1000, value = (st: Start) => goals.filter(g => dist(g.p.at, st.at) < far).map(g => g.w * (.3 + fits(guess([st.at, g.p.at, st.at], ground, v), w.hours * 1.1))).sort((a, b) => b - a).slice(0, 4).reduce((a, b) => a + b, 0) * (st.place ? .4 + parkable(st.place) : 1);
  const S: Start[] = [], G: Goal[] = [];
  for (const { st } of starts.map(st => ({ st, x: value(st) })).filter(x => x.x > 0).sort((a, b) => b.x - a.x)) { if (S.length === 3) break; if (S.every(o => dist(o.at, st.at) > 900)) S.push(st); }
  // a goal that fills the time comes before a grander one that is out of reach
  const fit = (g: Goal) => g.w * (.25 + Math.max(0, ...S.map(o => fits(guess([o.at, g.p.at, o.at], ground, v), w.hours * 1.1))));
  for (const g of goals.map(g => ({ g, x: fit(g) })).sort((a, b) => b.x - a.x).map(x => x.g)) { if (G.length === 10 - S.length) break; if (S.some(o => dist(o.at, g.p.at) < far) && G.every(o => dist(o.p.at, g.p.at) > 350)) G.push(g); }
  return { starts: S, goals: G };
}
/** The best of them that differ: no goal twice, no more than two that start in the same corner. */
export function different(list: Plan[], n: number, skip: Set<string> = new Set()): Plan[] {
  const goals = new Set(skip), out: Plan[] = [];
  for (const p of list) { if (out.length === n) break; if (p.goals.some(g => goals.has(g.name)) || (p.park && out.filter(o => dist(o.start, p.start) < 2500).length >= 2)) continue; p.goals.forEach(g => goals.add(g.name)); out.push(p); }
  return out;
}

/* ---- the way itself ---- */
/** The share of `b` that runs where `a` runs. */
export function shared(a: Route, b: Route): number {
  const n = Math.max(12, Math.min(80, Math.round(b.length / 120))); let hit = 0;
  for (let i = 0; i <= n; i++) { const p = b.line[Math.round(i / n * (b.line.length - 1))]; if (snap(a.line, a.len, p).off < 30) hit++; }
  return hit / (n + 1);
}
/** Two ways as one, with a stop between them. */
export function join(a: Route, b: Route): Route {
  const at = a.line.length - 1, end = a.len[at], line = [...a.line, ...b.line.slice(1)], len = [...a.len, ...b.len.slice(1).map(x => x + end)];
  return { ...a, time: a.time + b.time, length: a.length + b.length, line, len, steps: [...a.steps, ...b.steps.map(s => ({ ...s, at: s.at + at }))], ferry: a.ferry || b.ferry, ends: [...(a.ends ?? [end]), ...(b.ends ?? [b.len[b.len.length - 1]]).map(x => x + end)] };
}
/** There and back by the pair of ways that shares the least, as long as neither is a big detour. */
export function round(there: Route[], back: Route[]): { route: Route; loop: number } {
  let best = { route: join(there[0], back[0]), loop: 1 - shared(there[0], back[0]), s: -1 }; const least = there[0].length + back[0].length;
  for (const a of there) for (const b of back) { const loop = 1 - shared(a, b), s = loop - Math.max(0, (a.length + b.length) / least - 1) * .8; if (s > best.s) best = { route: join(a, b), loop, s }; }
  return { route: best.route, loop: best.loop };
}
/** Of one way with stops: the share that is not walked twice. */
export function once(r: Route): number {
  const total = r.len[r.len.length - 1], n = Math.max(20, Math.min(450, Math.round(total / 40))), near = Math.max(32, total / n * .8), pts = Array.from({ length: n + 1 }, (_, k) => ({ m: total * k / n, p: pointAt(r.line, r.len, total * k / n).at }));
  return 1 - pts.filter(a => pts.some(b => Math.abs(b.m - a.m) > 400 && Math.min(a.m, b.m) + total - Math.max(a.m, b.m) > 400 && dist(a.p, b.p) < near)).length / pts.length;
}

export type Ground = { path: number; paved: number; sac: number };
/** What lies underfoot, from the edges the server names. Trails without a grade count as the easiest. */
export function underfoot(edges: { length: number; use?: string; surface?: string; sac_scale?: number }[]): Ground {
  let all = 0, path = 0, paved = 0, sac = 0; const hard = new Map<number, number>();
  for (const e of edges) { all += e.length; if (["path", "footway", "steps", "mountain_bike", "pedestrian", "bridleway"].includes(e.use ?? "") || (e.use === "track" && e.surface === "path")) path += e.length; if (/^paved/.test(e.surface ?? "")) paved += e.length; if (e.sac_scale) hard.set(e.sac_scale, (hard.get(e.sac_scale) ?? 0) + e.length); }
  for (const [k, l] of hard) if (l > .015) sac = Math.max(sac, k);
  return { path: all ? path / all : 0, paved: all ? paved / all : 0, sac };
}

/** How nice it is, 0 to about 100: the goal, a round instead of the same way back, trails instead of tarmac, the time that was
 *  asked for, a short drive, what lies and falls there, and daylight: `night` is the ms walked with the sun down. Snow stops an easy walker sooner than a strong one. */
export function rate(h: Omit<Hike, "score">, w: Wish, value: number, night = 0): number {
  const f = fits(h.time, w.hours); if (!f) return 0;
  let s = 30 * Math.min(1.3, value) + 18 * h.loop + 16 * h.path - 22 * h.paved + 24 * f; if (w.drive) s -= 8 * h.drive / 60 / w.drive;
  return Math.max(1, s - spoil(h.sky, w.level) - Math.min(30, night / 3600000 * 18));
}
export function spoil(a: Air | null, level: number): number {
  if (!a) return 0; const deep = [8, 15, 30, 45][level];
  return Math.min(45, Math.max(0, a.snow - deep) * .9) + Math.min(22, a.wet * 4) + (a.gusts > 60 ? Math.min(20, (a.gusts - 60) * .6) : 0) + (a.code >= 95 ? 15 : 0);
}

/* ---- the day ---- */
/** When the sun goes down (or comes up) that day, or null where it does neither. */
export function edge(day: Date, at: Pt, down: boolean): Date | null {
  const d = new Date(day); d.setHours(down ? 12 : 0, 0, 0, 0); let was = sun(d, at[1], at[0]).altitude;
  for (let i = 1; i <= 720; i++) { const x = new Date(d.getTime() + i * 60000), a = sun(x, at[1], at[0]).altitude; if (down ? was > -.8 && a <= -.8 : was < -.8 && a >= -.8) return x; was = a; }
  return null;
}
/** Now if that gets you back to the car by daylight, else the next morning: at eight, later where the sun is not up yet when the
 *  walk begins, and earlier where a long day would end in the dark. */
export function firstStart(now: Date, at: Pt, w: Wish): Date | null {
  const road = w.drive * 60000, walk = w.hours * 3600000, dark = edge(now, at, true), up = edge(now, at, false), there = now.getTime() + road;
  if (!dark || (there + walk <= dark.getTime() && (!up || there >= up.getTime()))) return null;
  const d = new Date(now); if (!up || now > up) d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0);
  const rise = edge(d, at, false), set = edge(d, at, true); if (!rise || !set) return d;
  const first = Math.ceil((rise.getTime() - 300000 - road) / 900000) * 900000, early = new Date(d).setHours(5, 0, 0, 0);
  if (first > d.getTime() || d.getTime() + road + walk > set.getTime()) d.setTime(Math.max(first, early)); return d;
}
/** Open-Meteo's hours of one place, summed up over the walk. */
export function airOf(hourly: Record<string, (number | null)[]>): Air {
  const l = (k: string) => (hourly[k] ?? []).filter((x): x is number => x !== null), most = (k: string) => Math.max(0, ...l(k)), t = l("temperature_2m");
  return { wet: Math.round(l("precipitation").reduce((a, b) => a + b, 0) * 10) / 10, snow: Math.round(most("snow_depth") * 100), gusts: Math.round(most("wind_gusts_10m")), temp: t.length ? Math.round(Math.max(...t)) || 0 : 0, code: most("weather_code"), ...(l("uv_index").length ? { uv: Math.round(most("uv_index") * 10) / 10 } : {}) };
}

/* ---- the route server ---- */
type F = typeof fetch;
const ll = (p: Pt) => ({ lat: +p[1].toFixed(5), lon: +p[0].toFixed(5) });
const post = async (path: string, body: unknown, signal: AbortSignal | undefined, f: F) => { const r = await f(SRC.valhalla + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
/** The land a car reaches in time, as one ring. */
export async function drivable(from: Pt, minutes: number, signal?: AbortSignal, f: F = fetch): Promise<Pt[]> {
  const j = await post("/isochrone", { locations: [ll(from)], costing: "auto", contours: [{ time: minutes }], polygons: true, generalize: 400 }, signal, f), g = j.features[0].geometry, rings: Pt[][] = g.type === "MultiPolygon" ? g.coordinates.map((c: Pt[][]) => c[0]) : [g.coordinates[0]];
  return rings.sort((a, b) => b.length - a.length)[0];
}
/** Seconds and metres by car to each place, null where no road leads. */
export async function driveTimes(from: Pt, to: Pt[], signal?: AbortSignal, f: F = fetch): Promise<({ time: number; length: number } | null)[]> {
  const j = await post("/sources_to_targets", { sources: [ll(from)], targets: to.map(ll), costing: "auto", units: "kilometers" }, signal, f);
  return (j.sources_to_targets[0] as any[]).map(x => (x.time === null || x.time === undefined ? null : { time: x.time, length: x.distance * 1000 }));
}
const foot = (hard: number) => ({ costing: "pedestrian", costing_options: { pedestrian: { max_hiking_difficulty: hard } } });
/** How far the nearest trail of that difficulty is from each place: a summit without one is no goal. Up to 100 places. */
export async function trailNear(at: Pt[], hard: number, signal?: AbortSignal, f: F = fetch): Promise<number[]> {
  const j: any[] = await post("/locate", { locations: at.map(ll), ...foot(hard), verbose: false }, signal, f);
  return j.map((x, i) => Math.min(Infinity, ...(x.edges ?? []).map((e: any) => dist(at[i], [e.correlated_lon, e.correlated_lat]))));
}
/** Metres on foot between all of up to ten places. */
export async function trails(at: Pt[], hard: number, signal?: AbortSignal, f: F = fetch): Promise<Ways> {
  const j = await post("/sources_to_targets", { sources: at.map(ll), targets: at.map(ll), ...foot(hard), units: "kilometers" }, signal, f), m = new Map<string, number>(), k = (a: Pt, b: Pt) => `${a}/${b}`;
  at.forEach((a, i) => at.forEach((b, n) => { const d = j.sources_to_targets[i][n]?.distance; if (typeof d === "number") m.set(k(a, b), d * 1000); })); return (a, b) => m.get(k(a, b)) ?? null;
}
export async function groundOf(line: Pt[], signal?: AbortSignal, f: F = fetch): Promise<Ground> {
  const j = await post("/trace_attributes", { shape: line.map(p => ({ lat: +p[1].toFixed(6), lon: +p[0].toFixed(6) })), shape_match: "walk_or_snap", costing: "pedestrian", costing_options: { pedestrian: { max_hiking_difficulty: 6 } }, filters: { attributes: ["edge.length", "edge.use", "edge.surface", "edge.sac_scale"], action: "include" } }, signal, f);
  return underfoot(j.edges);
}
/** The steepest 150 m of a way, as rise over run. It keeps the worst out where nobody says how hard a trail is, and no more
 *  than that: around Kochel half of the T4 trails are no steeper than half of the T2 ones, so the panel warns as well. */
export function steepest(p: Profile): number { let k = 0, m = 0; for (let i = 1; i < p.length; i++) { while (k + 1 < i && p[i][0] - p[k + 1][0] >= 150) k++; const run = p[i][0] - p[k][0]; if (run >= 150) m = Math.max(m, Math.abs(p[i][1] - p[k][1]) / run); } return m; }
export const STEEP = [.4, .6, .8, 1];
/** Points of a line every so many metres, both ends included. */
export const every = (line: Pt[], len: number[], step: number): Pt[] => { const out = [line[0]]; let last = 0; for (let i = 1; i < line.length - 1; i++) if (len[i] - last >= step) { out.push(line[i]); last = len[i]; } out.push(line[line.length - 1]); return out; };
export const summit = (p: Profile) => Math.round(Math.max(...p.map(x => x[1])));
