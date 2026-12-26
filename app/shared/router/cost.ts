// What a stretch of road costs each way of travelling, in seconds. `time` is the honest duration (the arrival time is
// made of it), `cost` is what the search minimises: the same for cars, with a taste for quiet ways on a bicycle.
import { BIKE_F, CAR_F, CLASS, classOf, cycleOf, DEST, FOOT, hardOf, LINK, ROUND, signalsOf, speedOf, surfaceOf, TOLL } from "./format";
export type Travel = "auto" | "bicycle" | "pedestrian";
export type Wish = { motorway?: boolean; toll?: boolean; ferry?: boolean; hard?: number };
const id = (c: (typeof CLASS)[number]) => CLASS.indexOf(c), FERRY = id("ferry"), STEPS = id("steps");
//            motorway trunk prim sec tert uncl resid living service track cycleway path footway pedest steps ferry road bridle
const CAR_DEF = [125, 95, 72, 66, 58, 48, 30, 10, 18, 15, 10, 8, 6, 8, 5, 18, 40, 8]; // no sign known
const CAR_CAP = [122, 108, 92, 86, 80, 68, 44, 12, 22, 18, 10, 8, 6, 8, 5, 18, 50, 8]; // how fast such a road really flows
const FLOW = [.9, .9, .85, .84, .82, .78, .74, .9, .8, .9, 1, 1, 1, 1, 1, 1, .8, 1]; // below the sign: curves, junctions, others
const BIKE_V = [16, 20, 20, 20, 19.5, 19, 18, 13, 14, 14.5, 19, 13, 10, 8, 3, 14, 17, 11];
const BIKE_TASTE = [4, 2.6, 1.75, 1.45, 1.2, 1.02, 1, 1.02, 1.12, 1.1, .86, 1.12, 1.15, 1.2, 6, 1.1, 1.1, 1.5];

export function speed(a: number, t: Travel): number { // km/h
  const c = classOf(a);
  if (t === "pedestrian") return c === STEPS ? 2.6 : c === FERRY ? 14 : [5, 4.9, 4.5, 3.6][Math.max(surfaceOf(a) > 2 ? 2 : surfaceOf(a) > 1 ? 1 : 0, hardOf(a))];
  if (t === "bicycle") return BIKE_V[c] * [1, .92, .78, .55][surfaceOf(a)] * [1, .85, .6, .4][hardOf(a)];
  const sign = speedOf(a); let v = sign ? Math.min(sign, CAR_CAP[c] * (sign >= 100 && c > 0 && c < 5 ? 1.05 : 1)) : CAR_DEF[c];
  if (c === 0 && sign && sign < 120) v = sign * 1.02;
  if (a & LINK) v = Math.min(v, c === 0 ? 72 : 48); if (a & ROUND) v = Math.min(v, 28);
  return Math.max(4, v * FLOW[c] * [1, .92, .75, .5][surfaceOf(a)]);
}
export const allowed = (a: number, t: Travel): boolean => (a & (t === "auto" ? CAR_F : t === "bicycle" ? BIKE_F : FOOT)) !== 0;
export const time = (a: number, dm: number, t: Travel): number => dm * .36 / speed(a, t) + signalsOf(a) * (t === "auto" ? 9 : t === "bicycle" ? 8 : 12);
export function cost(a: number, dm: number, t: Travel, w: Wish): number {
  if (t === "pedestrian" && w.hard !== undefined && hardOf(a) >= Math.min(w.hard, 3)) return Infinity; // T2 is 1 here; T4 to T6 are all 3, so none of them
  let c = time(a, dm, t); const k = classOf(a);
  if (t === "auto") { if (w.motorway && k === 0) c *= 8; if (w.toll && a & TOLL) c *= 8; if (a & DEST) c = c * 1.6 + 4; if (k === 9) c *= 2; }
  else if (t === "bicycle") { let f = BIKE_TASTE[k]; const y = cycleOf(a); if (k < 5 && y === 2) f = Math.min(f, 1); else if (k < 5 && y === 1) f = 1 + (f - 1) * .55; if (y === 3) f = .85; if (k > 4 && y === 2) f = Math.min(f, .9); const v = speedOf(a); if (k < 5 && y < 2 && v >= 70) f *= 1.35; c *= f; }
  else { if (k < 3) c *= 1.35; else if (k > 8 && k !== FERRY && k !== STEPS) c *= .94; }
  if (k === FERRY) c = (w.ferry ? c * 6 : c) + 300;
  return c;
}
/** Seconds lost in a turn of `deg` degrees (right positive, as one drives on the right). */
export function turn(deg: number, t: Travel, from: number, to: number, signal: boolean): number {
  const d = Math.abs(deg); if (t === "pedestrian") return 0;
  if (t === "bicycle") return d < 35 ? 0 : d > 150 ? 12 : deg < 0 ? (classOf(from) < 5 ? 8 : 4) : 2.5;
  if (d < 30) return classOf(to) > classOf(from) + 3 ? 1 : 0; if (d > 160) return 45;
  return (deg < 0 ? 7.5 : 4) + (signal ? 0 : deg < 0 && classOf(from) >= 5 && classOf(to) < 4 ? 7 : 0);
}
export const VMAX: Record<Travel, number> = { auto: 122 / 3.6, bicycle: 21 / 3.6 / .84, pedestrian: 5.35 / 3.6 }; // m/s of cost, never beaten (ferries start with 300 s)
