// The weather on the way: when you are where on a walk or a ride, and what the forecast says for that place, height and hour.
import { lengths, pointAt, type Pt } from "./geo";
import { AIR, decks, hourOf, thickness, type Deck } from "./weather";

export const AHEAD = AIR + ",freezing_level_height,precipitation";
export type Profile = [number, number][]; // metres along the line, metres above the sea
export type Spot = { m: number; e: number; lon: number; lat: number; at: number };
export type Hours = { from: number; hourly: Record<string, (number | null)[]> };
/** `melt`: below it snow turns to rain. `wet` 0 to 1, how thick it falls. */
export type Ahead = { m: number; e: number; at: number; temp: number; melt: number; wet: number; decks: Deck[] };

/** Seconds from the start at every point of the profile. On foot by the rule of the alpine clubs: 5 km of way, 300 m up or 500 m down take an hour,
 *  and of the time for the way and the time for the height the longer one counts whole, the shorter half; never faster than the router
 *  says. A ride keeps the router's time, more of it uphill. */
export function pace(p: Profile, seconds: number, foot: boolean): number[] {
  const calm = p.map((_, i) => { const n = p.slice(Math.max(0, i - 2), i + 3); return n.reduce((a, x) => a + x[1], 0) / n.length; }), out = [0];
  for (let i = 1; i < p.length; i++) {
    const way = (p[i][0] - p[i - 1][0]) * .72, rise = calm[i] - calm[i - 1];
    if (foot) { const high = rise > 0 ? rise * 12 : -rise * 7.2; out.push(out[i - 1] + Math.max(way, high) + Math.min(way, high) / 2); }
    else out.push(out[i - 1] + (p[i][0] - p[i - 1][0]) + Math.max(0, rise) * 12);
  }
  const all = out[out.length - 1] || 1; return foot && all >= seconds ? out : out.map(x => x / all * seconds);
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
    return { m: s.m, e: s.e, at: s.at, temp, melt: mix("freezing_level_height", s.e + temp / .0065) - 250, wet: thickness(b.precipitation ?? 0), decks: decks(near, floor, (valley.temperature_2m ?? 0) - (valley.dew_point_2m ?? 0)) };
  });
}
/** What holds `m` metres along the way, between the places that were asked for. A deck glides to the one it touches next door, else it ends halfway. */
export function along(list: Ahead[], m: number): Omit<Ahead, "e"> {
  const j = Math.max(1, list.findIndex(x => x.m >= m)), a = list[j - 1], b = list[j] ?? a, u = b.m > a.m ? Math.min(1, Math.max(0, (m - a.m) / (b.m - a.m))) : 0, mix = (x: number, y: number) => x + (y - x) * u, [n, o] = u < .5 ? [a, b] : [b, a];
  return { m, at: mix(a.at, b.at), temp: mix(a.temp, b.temp), melt: mix(a.melt, b.melt), wet: n.wet, decks: n.decks.map(d => { const p = o.decks.find(x => x.base < d.top && d.base < x.top); if (!p) return d; const [x, y] = n === a ? [d, p] : [p, d]; return { base: mix(x.base, y.base), top: mix(x.top, y.top), cover: mix(x.cover, y.cover) }; }) };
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
