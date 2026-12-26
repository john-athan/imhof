import { expect, test } from "bun:test";
import { burns, clearUv, crossing, daylight, nightly, tight, uvLevel } from "../shared/daylight";
import { firstStart, rate } from "../shared/hike";
import { moon, phase } from "../shared/moon";
import type { Pt } from "../shared/geo";

const ALPS: Pt = [11.7, 47.68], CAPE: Pt = [18.4, -33.9], T = Date.parse, near = (a: number | null, b: string, min = 3) => expect(Math.abs((a ?? 0) - T(b)) / 60000).toBeLessThanOrEqual(min);
const stay = (at: Pt, a: string, b: string, e = 0) => daylight([{ at, e, t: T(a) }, { at, e, t: T(b) }]);
/** Minutes from a moment to the next rise or set of the Moon. */
const turns = (at: Pt, from: string) => { const up = (t: number) => moon(new Date(t), at[1], at[0]).altitude > -.83, t0 = T(from), was = up(t0); for (let t = t0; t < t0 + 864e5; t += 60000) if (up(t) !== was) return t; return null; };

test("sun and Moon keep the times of the US Naval Observatory", () => {
  near(crossing(T("2026-12-26T00:00Z"), ALPS), "2026-12-26T07:01Z"); near(crossing(T("2026-12-26T12:00Z"), ALPS), "2026-12-26T15:27Z"); near(crossing(T("2027-06-21T12:00Z"), ALPS), "2027-06-21T19:15Z"); near(crossing(T("2027-03-15T12:00Z"), CAPE), "2027-03-15T17:05Z");
  near(turns(ALPS, "2026-12-26T00:00Z"), "2026-12-26T09:05Z", 5); near(turns(ALPS, "2026-12-26T12:00Z"), "2026-12-26T18:36Z", 5); near(turns(ALPS, "2027-06-21T12:00Z"), "2027-06-21T21:09Z", 5); near(turns(CAPE, "2027-03-15T10:00Z"), "2027-03-15T12:03Z", 5); near(turns(ALPS, "2027-01-15T00:00Z"), "2027-01-15T09:48Z", 5);
  expect(phase(new Date("2026-12-26T12:00Z")).lit).toBeCloseTo(.92, 1);
});
test("a way that ends after sunset says since when, how dark it gets and when to leave instead", () => {
  const d = stay(ALPS, "2026-12-26T12:00Z", "2026-12-26T17:00Z"); near(d.set, "2026-12-26T15:27Z"); near(d.latest, "2026-12-26T10:27Z"); expect(d.rise).toBeNull(); expect(d.down / 60000).toBeCloseTo(93, -1); expect(d.dark / 60000).toBeCloseTo(57, -1); expect(d.moon!.up).toBeNull(); expect(nightly(d)).toBe(true);
  expect(stay(ALPS, "2026-12-26T12:00Z", "2026-12-26T21:00Z").moon!.up![0]).toBeGreaterThan(T("2026-12-26T18:25Z")); expect(stay(ALPS, "2026-12-26T07:30Z", "2026-12-26T19:30Z").latest).toBeNull(); // twelve hours do not fit into that day
  const dawn = stay(ALPS, "2026-12-26T04:00Z", "2026-12-26T10:00Z").moon!; expect(dawn.up![0]).toBe(dawn.night[0]); expect(dawn.up![1]).toBe(dawn.night[1]); near(dawn.night[1], "2026-12-26T06:25Z", 6);
});
test("a start before sunrise and a whole night are told apart", () => {
  const a = stay(ALPS, "2026-12-26T05:00Z", "2026-12-26T09:00Z"); near(a.rise, "2026-12-26T07:01Z"); expect(a.set).toBeNull(); const n = stay(ALPS, "2026-12-26T20:00Z", "2026-12-26T23:00Z"); expect(n.down).toBeCloseTo(3 * 3600000); near(n.rise, "2026-12-27T07:01Z");
  const pole = stay([15.6, 78.2], "2026-12-26T10:00Z", "2026-12-26T12:00Z"); expect(pole.rise).toBeNull(); expect(pole.down).toBeCloseTo(7200000);
});
test("light all the way is no news, a close finish is", () => {
  const d = stay(ALPS, "2026-12-26T09:00Z", "2026-12-26T13:00Z"); expect(nightly(d) || tight(d)).toBe(false); expect(d.moon).toBeNull(); expect(tight(stay(ALPS, "2026-12-26T11:00Z", "2026-12-26T15:00Z"))).toBe(true); expect(tight(stay(ALPS, "2026-12-26T14:50Z", "2026-12-26T15:10Z"))).toBe(false);
});
test("a wall in the south takes the winter sun, not the summer sun", () => {
  const wall = (p: Pt) => (p[1] < ALPS[1] - .01 ? 1800 : 800), day = (d: string) => [{ at: ALPS, e: 800, t: T(d + "T09:00Z") }, { at: ALPS, e: 800, t: T(d + "T13:00Z") }];
  expect(daylight(day("2026-12-26"), wall).sunny!).toBeLessThan(1800000); expect(daylight(day("2027-06-21"), wall).sunny!).toBeCloseTo(4 * 3600000); expect(daylight(day("2026-12-26"), () => 800).sunny!).toBeCloseTo(4 * 3600000); expect(daylight(day("2026-12-26"), () => null).sunny).toBeNull();
});
test("the clear sky's UV follows the height of the sun, and snow lowers the bar for a warning", () => {
  expect(clearUv(-3)).toBe(0); expect(clearUv(66)).toBeGreaterThan(8); expect(clearUv(66)).toBeLessThan(11); expect(clearUv(19)).toBeLessThan(1.5); expect([2.4, 3, 6, 8, 11].map(uvLevel)).toEqual([0, 1, 2, 3, 4]);
  expect(burns(6, 0)).toBe(true); expect(burns(4, 0)).toBe(false); expect(burns(4, .3)).toBe(true); expect(burns(1, 2)).toBe(false); near(stay(ALPS, "2027-06-21T07:00Z", "2027-06-21T15:00Z").uv.at, "2027-06-21T11:15Z", 5);
});
test("the first start waits for the sun, and a long day begins early", () => {
  const at = (w: any, now = "2026-12-26T15:00Z", p = ALPS) => firstStart(new Date(now), p, w)!, long = at({ hours: 7.5, level: 1, drive: 60 }), foot = long.getTime() + 3600000;
  expect(foot).toBeGreaterThanOrEqual(T("2026-12-27T06:55Z")); expect(foot).toBeLessThan(T("2026-12-27T07:20Z")); expect(foot + 7.5 * 3600000).toBeLessThan(T("2026-12-27T15:30Z"));
});
test("hours without sun cost a hike its place", () => {
  const h: any = { time: 14400, loop: 1, path: 1, paved: 0, drive: 0, sky: null }, w = { hours: 4, level: 1, drive: 60 }; expect(rate(h, w, 1, 3600000)).toBeCloseTo(rate(h, w, 1) - 18); expect(rate(h, w, 1, 9e9)).toBeCloseTo(rate(h, w, 1) - 30);
});
