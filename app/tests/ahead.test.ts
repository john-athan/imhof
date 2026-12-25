import { expect, test } from "bun:test";
import { ahead, along, gist, pace, spots, type Hours, type Profile } from "../shared/ahead";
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
  const p = (m: number, decks: any[]) => ({ m, e: 500, at: 0, temp: 0, melt: 0, wet: 0, decks }), a = p(0, [{ base: 1000, top: 1500, cover: 1 }]), b = p(100, [{ base: 1200, top: 1700, cover: 1 }]);
  expect(along([a, b], 50).decks[0].base).toBe(1100); expect(along([a, p(100, [])], 40).decks).toHaveLength(1); expect(along([a, p(100, [])], 60).decks).toHaveLength(0);
});
