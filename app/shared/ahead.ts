// The weather on the way: when you are where on a walk or a ride, and what the forecast says for that place, height and hour.
import { lengths, pointAt, type Pt } from "./geo";
import type { Tempo } from "./routes";
import { AIR, decks, hourOf, thickness, type Deck } from "./weather";

export const AHEAD = AIR + ",freezing_level_height,precipitation,apparent_temperature,wind_speed_10m,wind_gusts_10m,visibility,snow_depth,uv_index";
export type Profile = [number, number][]; // metres along the line, metres above the sea
export type Spot = { m: number; e: number; lon: number; lat: number; at: number };
export type Hours = { from: number; hourly: Record<string, (number | null)[]> };
/** `melt`: below it snow turns to rain. `wet` 0 to 1, how thick it falls, `rate` the same in mm an hour. `sight` in metres, `lying` snow in metres. */
export type Ahead = { m: number; e: number; at: number; temp: number; melt: number; wet: number; rate: number; feels: number; wind: number; gusts: number; sight: number | null; lying: number; uv: number | null; decks: Deck[] };

/** Seconds from the start at every point of the profile. On foot by the rule of the alpine clubs: 5 km of way, 300 m up or 500 m down take an hour,
 *  and of the time for the way and the time for the height the longer one counts whole, the shorter half; never faster than the router
 *  says, unless somebody's own tempo is given. A ride keeps the router's time, more of it uphill. */
export function pace(p: Profile, seconds: number, foot: boolean, own?: Tempo): number[] {
  const v = own ?? { flat: 5, up: 300, down: 500 };
  const calm = p.map((_, i) => { const n = p.slice(Math.max(0, i - 2), i + 3); return n.reduce((a, x) => a + x[1], 0) / n.length; }), out = [0];
  for (let i = 1; i < p.length; i++) {
    const way = (p[i][0] - p[i - 1][0]) * 3.6 / v.flat, rise = calm[i] - calm[i - 1];
    if (foot) { const high = rise > 0 ? rise * 3600 / v.up : -rise * 3600 / v.down; out.push(out[i - 1] + Math.max(way, high) + Math.min(way, high) / 2); }
    else out.push(out[i - 1] + (p[i][0] - p[i - 1][0]) + Math.max(0, rise) * 12);
  }
  const all = out[out.length - 1] || 1; return foot && (own || all >= seconds) ? out : out.map(x => x / all * seconds);
}
/** Up to a dozen places to ask for: evenly along the way, and the highest one. */
export function spots(line: Pt[], p: Profile, times: number[], start: number): Spot[] {
  const n = Math.min(11, Math.max(3, Math.round(p[p.length - 1][0] / 1500) + 1)), pick = new Set(Array.from({ length: n }, (_, i) => Math.round(i / (n - 1) * (p.length - 1)))), len = lengths(line);
  pick.add(p.reduce((b, x, i) => (x[1] > p[b][1] ? i : b), 0));
  return [...pick].sort((a, b) => a - b).map(i => { const { at } = pointAt(line, len, p[i][0]); return { m: p[i][0], e: p[i][1], lon: at[0], lat: at[1], at: start + times[i] * 1000 }; });
}
export function ahead(at: Spot[], hours: Hours[]): Ahead[] {
  const floor = Math.min(...at.map(s => s.e)), low = at.findIndex(s => s.e === floor);
  return at.map((s, i) => {
    const t = (s.at - hours[i].from) / 3600000, a = hourOf(hours[i].hourly, Math.floor(t)), b = hourOf(hours[i].hourly, Math.ceil(t)), u = t % 1, near = u < .5 ? a : b;
    const mix = (k: string, or: number) => { const x = a[k] ?? b[k] ?? or; return x + ((b[k] ?? x) - x) * u; }, temp = mix("temperature_2m", 0);
    const valley = hourOf(hours[low].hourly, Math.round(t)); // how far the air has to rise is measured where the way is lowest
    return { m: s.m, e: s.e, at: s.at, temp, melt: mix("freezing_level_height", s.e + temp / .0065) - 250, wet: thickness(b.precipitation ?? 0), rate: b.precipitation ?? 0, feels: mix("apparent_temperature", temp), wind: mix("wind_speed_10m", 0), gusts: mix("wind_gusts_10m", 0), sight: near.visibility ?? null, lying: mix("snow_depth", 0), uv: a.uv_index == null && b.uv_index == null ? null : mix("uv_index", 0), decks: decks(near, floor, (valley.temperature_2m ?? 0) - (valley.dew_point_2m ?? 0)) };
  });
}
/** What holds `m` metres along the way, between the places that were asked for. A deck glides to the one it touches next door, else it ends halfway. */
export function along(list: Ahead[], m: number): Omit<Ahead, "e"> {
  const j = Math.max(1, list.findIndex(x => x.m >= m)), a = list[j - 1], b = list[j] ?? a, u = b.m > a.m ? Math.min(1, Math.max(0, (m - a.m) / (b.m - a.m))) : 0, mix = (x: number, y: number) => x + (y - x) * u, [n, o] = u < .5 ? [a, b] : [b, a];
  return { m, at: mix(a.at, b.at), temp: mix(a.temp, b.temp), melt: mix(a.melt, b.melt), wet: n.wet, rate: n.rate, feels: mix(a.feels, b.feels), wind: mix(a.wind, b.wind), gusts: mix(a.gusts, b.gusts), sight: n.sight, lying: mix(a.lying, b.lying), uv: a.uv === null || b.uv === null ? n.uv : mix(a.uv, b.uv), decks: n.decks.map(d => { const p = o.decks.find(x => x.base < d.top && d.base < x.top); if (!p) return d; const [x, y] = n === a ? [d, p] : [p, d]; return { base: mix(x.base, y.base), top: mix(x.top, y.top), cover: mix(x.cover, y.cover) }; }) };
}
/** Decks that touch from one point of the way to the next are one cloud: `at` has its edges at the points `i` where it is there. */
export function cloudRuns(way: Deck[][]): { at: { i: number; base: number; top: number }[]; cover: number }[] {
  type Run = ReturnType<typeof cloudRuns>[0]; const done: Run[] = []; let open: { d: Deck; r: Run }[] = [];
  way.forEach((decks, i) => { const next: typeof open = []; for (const d of decks) { const o = open.find(x => x.d.base < d.top && d.base < x.d.top && !next.some(n => n.r === x.r)), r = o?.r ?? { at: [], cover: 0 }; if (!o) done.push(r); r.at.push({ i, base: d.base, top: d.top }); r.cover = Math.max(r.cover, d.cover); next.push({ d, r }); } open = next; });
  return done;
}
export type Gist = { inside: { from: number; to: number; h: number } | null; whole: boolean; over: number | null; under: number | null; wet: { at: number; snow: boolean } | null };
/** The way in one sentence: when it is in cloud, or how high the clouds hang over it (`over`) or how far they reach up below it (`under`), and when it first rains or snows. */
export function gist(list: Ahead[], p: Profile): Gist {
  let inside: Gist["inside"] = null, count = 0, over = Infinity, under = -Infinity, wet: Gist["wet"] = null;
  for (const [m, e] of p) {
    const w = along(list, m), d = w.decks.find(x => e >= x.base && e <= x.top);
    if (d) { count++; inside ??= { from: w.at, to: w.at, h: e }; inside.to = w.at; inside.h = Math.min(inside.h, e); }
    for (const x of w.decks) { if (x.base > e) over = Math.min(over, x.base); if (x.top < e) under = Math.max(under, x.top); }
    if (!wet && w.wet > 0) wet = { at: w.at, snow: e > w.melt };
  }
  return { inside, whole: count === p.length, over: over < Infinity ? over : null, under: under > -Infinity ? under : null, wet };
}

type Range = [number, number];
/** From the least to the most of everything on the way. `rain` in mm and `snow` in cm are what falls on you while you are on it, `cloud` the share of the time spent inside one, `base` the lowest that is not left below, `uv` the strongest sunburn index and when. */
export type Span = { e: Range; temp: Range; feels: number; wind: Range; gusts: { most: number; at: number }; rain: number; snow: number; wet: Range | null; most: number; cloud: number; base: number | null; sight: Range | null; lying: Range; uv: { most: number; at: number } | null };
export function span(list: Ahead[], p: Profile): Span {
  const w = p.map(([m, e]) => ({ ...along(list, m), e })), range = (l: number[]): Range => [Math.min(...l), Math.max(...l)], sights = w.flatMap(x => (x.sight === null ? [] : [x.sight])), bases = w.flatMap(x => x.decks.filter(d => d.top >= x.e).map(d => d.base));
  const burn = w.reduce<{ most: number; at: number } | null>((b, x) => (x.uv !== null && (!b || x.uv > b.most) ? { most: x.uv, at: x.at } : b), null), top = w.reduce((b, x) => (x.gusts > b.gusts ? x : b), w[0]), all = w[w.length - 1].at - w[0].at || 1; let rain = 0, snow = 0, cloud = 0, wet: Range | null = null;
  for (let i = 1; i < w.length; i++) {
    const x = w[i], h = (x.at - w[i - 1].at) / 3600000; if (x.decks.some(d => x.e >= d.base && x.e <= d.top)) cloud += h * 3600000 / all;
    if (x.rate >= .1) { if (x.e > x.melt) snow += x.rate * h * .7; else rain += x.rate * h; wet = [wet?.[0] ?? w[i - 1].at, x.at]; } // the models reckon 7 mm of water to 10 cm of snow
  }
  return { e: range(w.map(x => x.e)), temp: range(w.map(x => x.temp)), feels: Math.min(...w.map(x => x.feels)), wind: range(w.map(x => x.wind)), gusts: { most: top.gusts, at: top.at }, rain, snow, wet, most: Math.max(...w.map(x => x.rate)), cloud, base: bases.length ? Math.min(...bases) : null, sight: sights.length ? range(sights) : null, lying: range(w.map(x => x.lying)), uv: burn };
}
/** Roads and rails go through a mountain, the terrain model over it: no point may stand higher than a grade of `g` from its neighbours allows. */
export function graded(p: Profile, g = .1): Profile {
  const e = p.map(x => x[1]);
  for (let i = 1; i < e.length; i++) e[i] = Math.min(e[i], e[i - 1] + (p[i][0] - p[i - 1][0]) * g);
  for (let i = e.length - 2; i >= 0; i--) e[i] = Math.min(e[i], e[i + 1] + (p[i + 1][0] - p[i][0]) * g);
  return p.map((x, i) => [x[0], e[i]]);
}
/** By public transport the timetable says when you are where, waiting included. */
export function timetable(p: Profile, legs: { shape: Pt[]; start: number; end: number }[]): number[] {
  const t0 = legs[0].start, ends: number[] = []; let sum = 0; for (const l of legs) { const n = lengths(l.shape); sum += n[n.length - 1] ?? 0; ends.push(sum); } const k = sum / (p[p.length - 1][0] || 1);
  return p.map(([m]) => { const x = m * k, i = Math.max(0, ends.findIndex(e => e >= x - .5)), from = i ? ends[i - 1] : 0, l = legs[i]; return (l.start - t0 + (l.end - l.start) * (ends[i] > from ? Math.min(1, Math.max(0, (x - from) / (ends[i] - from))) : 0)) / 1000; });
}
