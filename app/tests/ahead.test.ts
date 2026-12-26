import { expect, test } from "bun:test";
import { ahead, along, gist, graded, pace, span, spots, timetable, type Hours, type Profile } from "../shared/ahead";
import { decks, LEVELS, sunlit, type Values } from "../shared/weather";

const HIGH: Record<number, number> = { 1000: 200, 975: 420, 950: 640, 925: 860, 900: 1080, 850: 1550, 800: 2050, 700: 3100, 600: 4300, 500: 5700, 400: 7300, 300: 9300 };
const air = (cover: (h: number) => number, more: Values = {}): Values => ({ temperature_2m: 5, dew_point_2m: 1, ...Object.fromEntries(LEVELS.flatMap(l => [[`geopotential_height_${l}hPa`, HIGH[l]], [`cloud_cover_${l}hPa`, cover(HIGH[l])]])), ...more });
test("a deck begins and ends where half the sky is cloud", () => { const [d, ...rest] = decks(air(h => (h === 1550 ? 100 : 0)), 500); expect(rest).toEqual([]); expect(d).toEqual({ base: 1315, top: 1800, cover: 1 }); });
test("clear air has no deck, a gap of a few metres is none", () => { expect(decks(air(() => 20), 500)).toEqual([]); expect(decks(air(h => (h > 1000 && h < 3500 ? (h === 2050 ? 48 : 90) : 0)), 500)).toHaveLength(1); });
test("two decks stay two", () => { expect(decks(air(h => (h === 1080 || h === 4300 ? 90 : 0)), 500).map(d => Math.round(d.base / 100))).toEqual([10, 38]); });
test("a deck on the ground is lifted to where air condenses, fog is not", () => { expect(decks(air(h => (h < 2000 ? 100 : 0)), 500)[0].base).toBe(1000); expect(decks(air(h => (h < 2000 ? 100 : 0), { dew_point_2m: 5 }), 500)[0].base).toBe(500); });
test("levels without values are left out", () => { expect(decks({ cloud_cover_850hPa: 100, geopotential_height_850hPa: null }, 0)).toEqual([]); });
test("the sun casts shadows only through a clear sky", () => {
  const a = (all: number | null, direct: number | null, cloud = 0) => sunlit({ elevation: 0, current: { shortwave_radiation: all, direct_radiation: direct, cloud_cover: cloud } as any });
  expect(a(500, 400)).toBe(1); expect(a(100, 2)).toBeLessThan(.05); expect(a(0, 0, 100)).toBeCloseTo(.1); expect(a(null, null, 0)).toBe(1);
});

const hill: Profile = Array.from({ length: 101 }, (_, i) => [i * 100, 600 + (i <= 50 ? i : 100 - i) * 20]); // 10 km, 1000 m up and down again
test("height takes its time on foot, a flat way keeps the router's", () => {
  expect(pace(hill, 7200, true)[100] / 3600).toBeCloseTo(6.3, 0); expect(pace([[0, 500], [1000, 500], [2000, 500]], 1500, true)[2]).toBe(1500); expect(pace(hill, 60000, true)[100]).toBeCloseTo(60000); const ride = pace(hill, 3600, false); expect(ride[100]).toBeCloseTo(3600); expect(ride[50]).toBeGreaterThan(2200);
});
const line: [number, number][] = [[12.6, 47.7], [12.7, 47.75]], T0 = Date.UTC(2026, 11, 26, 7), forecast = (cover: (h: number) => number, more: Values = {}): Hours => ({ from: T0, hourly: Object.fromEntries(Object.entries(air(cover, { freezing_level_height: 1500, precipitation: 0, ...more })).map(([k, v]) => [k, Array(10).fill(v)])) });
const walk = (cover: (h: number) => number, more?: Values) => { const at = spots(line, hill, pace(hill, 7200, true), T0); return ahead(at, at.map(() => forecast(cover, more))); };
test("the summit is always asked for", () => { expect(spots(line, hill, pace(hill, 7200, true), T0).some(s => s.e === 1600)).toBe(true); });
test("the way enters the cloud at its base and leaves it there", () => {
  const w = walk(h => (h >= 1500 && h < 2500 ? 100 : 0)), g = gist(w, hill); expect(w[0]).toMatchObject({ melt: 1250, wet: 0 }); expect(g.whole).toBe(false); expect(g.inside!.h).toBeGreaterThan(1290); expect(g.inside!.h).toBeLessThan(1350); expect(g.inside!.from).toBeGreaterThan(T0 + 3600000); expect(g.inside!.to).toBeGreaterThan(g.inside!.from);
});
test("clouds over the way, under it, none", () => {
  expect(gist(walk(h => (h > 3000 ? 100 : 0)), hill)).toMatchObject({ inside: null, under: null, wet: null }); expect(gist(walk(h => (h > 3000 ? 100 : 0)), hill).over).toBeCloseTo(2575); expect(gist(walk(() => 0), hill)).toMatchObject({ inside: null, over: null, under: null });
  expect(gist(walk(h => (h > 3000 ? 100 : 0), { precipitation: 1 }), hill).wet).toEqual({ at: T0, snow: false });
});
test("a deck glides to its neighbour, one without a neighbour ends halfway", () => {
  const p = (m: number, decks: any[]) => ({ m, e: 500, at: 0, temp: 0, melt: 0, wet: 0, rate: 0, feels: 0, wind: 0, gusts: 0, sight: null, lying: 0, decks }), a = p(0, [{ base: 1000, top: 1500, cover: 1 }]), b = p(100, [{ base: 1200, top: 1700, cover: 1 }]);
  expect(along([a, b], 50).decks[0].base).toBe(1100); expect(along([a, p(100, [])], 40).decks).toHaveLength(1); expect(along([a, p(100, [])], 60).decks).toHaveLength(0);
});

test("the span of the way: least and most, what falls, and how long it is in cloud", () => {
  const w = span(walk(h => (h >= 1500 && h < 2500 ? 100 : 0), { precipitation: 2, wind_speed_10m: 12, wind_gusts_10m: 48, apparent_temperature: -4, visibility: 900, snow_depth: .2, uv_index: 6.4 }), hill); expect(w.uv!.most).toBeCloseTo(6.4);
  expect(w.e).toEqual([600, 1600]); expect(w.feels).toBeCloseTo(-4); expect(w.gusts.most).toBeCloseTo(48); expect(w.wind[1]).toBeCloseTo(12); expect(w.sight).toEqual([900, 900]); expect(w.lying[1]).toBeCloseTo(.2);
  expect(w.rain).toBeGreaterThan(3); expect(w.snow).toBeGreaterThan(1); expect(w.rain + w.snow / .7).toBeCloseTo(2 * pace(hill, 7200, true)[100] / 3600, 0); expect(w.wet![0]).toBe(T0); // rain below 1250 m, snow above
  expect(w.cloud).toBeGreaterThan(.1); expect(w.cloud).toBeLessThan(.6); const dry = span(walk(() => 0), hill); expect(dry).toMatchObject({ rain: 0, snow: 0, wet: null, cloud: 0, base: null, sight: null, uv: null });
});
test("a road goes through the mountain, not over it", () => {
  const p: Profile = [[0, 1000], [1000, 1010], [3000, 2400], [5000, 1050], [6000, 1040]], g = graded(p); expect(g[2][1]).toBeCloseTo(1210); expect(g[0]).toEqual([0, 1000]); expect(graded(hill.map(x => [x[0], x[1] / 4]))[50][1]).toBe(400);
});
test("the timetable says when you are where, waiting included", () => {
  const legs = [{ shape: [[12, 48], [12.1, 48]] as [number, number][], start: 0, end: 600000 }, { shape: [[12.1, 48], [12.2, 48]] as [number, number][], start: 1800000, end: 2400000 }], t = timetable([[0, 0], [3700, 0], [7400, 0], [11100, 0], [14900, 0]], legs);
  expect(t[0]).toBe(0); expect(t[1]).toBeCloseTo(298, -1); expect(t[3]).toBeGreaterThan(2000); expect(t[4]).toBeCloseTo(2400);
});
