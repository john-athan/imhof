// What the sky does while you are out: how much of the way lies before sunrise or after sunset, whether the Moon helps then,
// how long the sun reaches the way over the mountains, and how strong it burns. All of it from time and place, without a net.
import type { Pt } from "./geo";
import { moon, phase } from "./moon";
import { horizon } from "./point";
import { sun } from "./sun";

/** Where you are at which moment, in ms. */
export type Stand = { at: Pt; e: number; t: number };
export type Daylight = {
  from: number; to: number;
  /** ms with the sun under the horizon, and of these in full darkness, after the twilight that still shows the way */
  down: number; dark: number;
  /** the sunrise that ends a start in the dark, the sunset that comes before the arrival; null if it is light then */
  rise: number | null; set: number | null;
  /** the last start that brings you there by sunset, null if you do arrive by then or no start of that day would */
  latest: number | null;
  /** ms left between the arrival and the sunset after it, null where that is more than three hours */
  spare: number | null;
  /** in the dark part: how much of the Moon is lit, and from when to when it is up, null if it is not; `night` is the dark itself, first moment to last */
  moon: { lit: number; up: [number, number] | null; night: [number, number] } | null;
  /** ms the sun reaches you over the mountains when the sky is clear; null without the height of the land */
  sunny: number | null;
  /** the strongest UV index of a clear sky */
  uv: { most: number; at: number };
};
const MIN = 60000, HOUR = 3600000, EDGE = -.8, NIGHT = -6;
const high = (t: number, at: Pt) => sun(new Date(t), at[1], at[0]).altitude;
/** The next moment the sun crosses the horizon at a place, looking forward or back for `far` ms. */
export function crossing(t: number, at: Pt, back = false, far = 24 * HOUR): number | null {
  const up = high(t, at) > EDGE; for (let i = MIN; i <= far; i += MIN) { const x = t + (back ? -i : i); if (high(x, at) > EDGE !== up) return x; } return null;
}
/** The UV index under a clear sky from the height of the sun (Madronich 2007, with an ordinary 300 units of ozone). */
export const clearUv = (altitude: number) => (altitude > 0 ? 12.5 * Math.sin(altitude * Math.PI / 180) ** 2.42 : 0);
/** 0 low, 1 moderate, 2 high, 3 very high, 4 extreme, as the World Health Organization names them. */
export const uvLevel = (uv: number) => { const n = Math.round(uv); return n < 3 ? 0 : n < 6 ? 1 : n < 8 ? 2 : n < 11 ? 3 : 4; };

export function daylight(way: Stand[], ground?: (p: Pt) => number | null): Daylight {
  const first = way[0], last = way[way.length - 1], from = first.t, to = last.t, all = Math.max(1, to - from), n = Math.min(600, Math.max(4, Math.ceil(all / MIN))), step = all / n;
  let down = 0, dark = 0, i = 0, lit = 0, up: [number, number] | null = null, night: [number, number] = [0, 0]; const uv = { most: 0, at: from };
  const where = (t: number) => { while (i < way.length - 2 && way[i + 1].t <= t) i++; return way[i + 1] && way[i + 1].t - t < t - way[i].t ? way[i + 1] : way[i]; };
  for (let k = 0; k < n; k++) {
    const t = from + (k + .5) * step, { at } = where(t), h = high(t, at), u = clearUv(h); if (u > uv.most) { uv.most = u; uv.at = t; }
    if (h <= EDGE) down += step;
    if (h <= NIGHT) { night = [dark ? night[0] : t - step / 2, t + step / 2]; dark += step; lit = phase(new Date(t)).lit; if (moon(new Date(t), at[1], at[0]).altitude > EDGE) up = [up?.[0] ?? t - step / 2, t + step / 2]; }
  }
  const early = high(from, first.at) <= EDGE, late = high(to, last.at) <= EDGE, set = late ? crossing(to, last.at, true) : null, latest = set === null ? null : set - all;
  const next = late ? null : crossing(to, last.at, false, 3 * HOUR);
  let sunny: number | null = null;
  if (ground && ground(first.at) !== null) { i = 0; sunny = 0; const m = Math.min(60, n); for (let k = 0; k < m; k++) { const t = from + (k + .5) * all / m, p = where(t), s = sun(new Date(t), p.at[1], p.at[0]); if (s.altitude > EDGE && s.altitude > horizon(ground, p.at, p.e, s.azimuth)) sunny += all / m; } }
  return { from, to, down, dark, rise: early ? crossing(from, first.at) : null, set, latest: latest !== null && high(latest, first.at) > EDGE ? latest : null, spare: next === null ? null : next - to, moon: dark ? { lit, up, night } : null, sunny, uv };
}
/** A few minutes without sun are no news. */
export const nightly = (d: Daylight) => d.down >= 5 * MIN;
/** So little time to spare that an ordinary break ends in the dark: under a sixth of the way, or under twenty minutes. */
export const tight = (d: Daylight) => !nightly(d) && d.spare !== null && d.to - d.from >= HOUR && d.spare < Math.max(20 * MIN, (d.to - d.from) / 6);
/** Worth a warning: high, or moderate with snow around that throws it back. `lying` in metres. */
export const burns = (uv: number, lying: number) => uvLevel(uv) >= 2 || (uvLevel(uv) === 1 && lying >= .05);
