import { afterEach, expect, test } from "bun:test";
import { cloudRuns, type Ahead, type Profile } from "../shared/ahead";
import { daylight } from "../shared/daylight";
import type { Pt } from "../shared/geo";
import { setLang } from "../shared/i18n";
import { PALETTES } from "../shared/light";
import { picture, skyColor, type Scene } from "../shared/picture";
import { besideWay, photosAlong, stands, type Photo } from "../shared/point";

afterEach(() => setLang("en"));
const AT: Pt = [12.65, 47.76], HOUR = 3600000, noon = Date.parse("2026-12-27T09:00:00Z");
const profile: Profile = Array.from({ length: 101 }, (_, i) => [i * 100, 650 + 576 * (1 - Math.abs(i - 50) / 50)]);
const scene = (sky: Partial<Ahead> | ((e: number) => Partial<Ahead>) | null, more: Partial<Scene> = {}, start = noon): Scene => {
  const times = profile.map((_, i) => start + i / 100 * 4 * HOUR);
  const ahead = sky && [0, 25, 50, 75, 100].map((i): Ahead => ({ m: profile[i][0], e: profile[i][1], at: times[i], temp: 3, melt: 2500, wet: 0, rate: 0, feels: 0, wind: 5, gusts: 8, sight: null, lying: 0, uv: 1, decks: [], ...(typeof sky === "function" ? sky(profile[i][1]) : sky) }));
  return { profile, times, at: AT, ahead, day: daylight(profile.map(([, e], i) => ({ at: AT, e, t: times[i] }))), up: 576, down: 576, length: 10000, goals: [{ m: 5000, name: "Zinnkopf" }], look: PALETTES.mittag, ...more };
};
const has = (svg: string, k: string) => svg.includes(`data-k="${k}"`);
const sound = (svg: string) => { expect(svg).not.toMatch(/NaN|undefined|Infinity/); expect(svg.startsWith("<svg")).toBe(true); return svg; };

test("only what the forecast says is drawn", () => {
  const dry = sound(picture(scene({}))); for (const k of ["cloud", "rain", "flakes", "limit", "lying", "sock", "edge", "moon"]) expect(has(dry, k), k).toBe(false);
  expect(has(dry, "sun")).toBe(true); expect(dry).toContain("Zinnkopf 1,226 m"); expect(dry).toContain("3°");
  const wild = sound(picture(scene(e => ({ decks: [{ base: 850, top: 3000, cover: 1 }], rate: 1, wet: .5, melt: 950, gusts: 20 + e / 30, lying: e > 1100 ? .12 : 0 }))));
  for (const k of ["cloud", "rain", "flakes", "limit", "lying", "sock"]) expect(has(wild, k), k).toBe(true);
  expect(wild).toContain("Clouds from 850 m"); expect(wild).toContain("Snow above 950 m"); expect(wild).toContain("12 cm of snow lying"); expect(wild).toContain("gusts 61 km/h");
});
test("rain below the snowfall limit only, snow above it only", () => {
  const warm = picture(scene({ rate: 1, wet: .5, melt: 5000 })), cold = picture(scene({ rate: 1, wet: .5, melt: 100 }));
  expect([has(warm, "rain"), has(warm, "flakes")]).toEqual([true, false]); expect([has(cold, "rain"), has(cold, "flakes")]).toEqual([false, true]);
});
test("without a forecast the land, the hours and the light remain", () => {
  const svg = sound(picture(scene(null))); expect(has(svg, "way")).toBe(true); expect(has(svg, "sun")).toBe(true); expect(svg).toContain("10 km"); expect(svg).not.toContain("°");
});
test("a way into the night shows the sunset, and the Moon when it is up", () => {
  const s = scene(null, {}, Date.parse("2026-12-27T14:00:00Z")), svg = sound(picture(s)); expect(has(svg, "edge")).toBe(true); expect(has(svg, "moon")).toBe(!!s.day!.moon?.up);
  expect(skyColor(40)).toBe(skyColor(80)); expect(skyColor(-30)).not.toBe(skyColor(20));
});
test("the trail: blaze and shares, a grade nobody mapped stays open", () => {
  setLang("de"); const svg = picture(scene(null, { trail: { sac: 3, path: .6, paved: .1, known: true }, drive: 2100 })); expect(svg).toContain(">T3<"); expect(svg).toContain("60 % auf Pfaden"); expect(svg).toContain("35 min"); expect(svg).toContain("Zinnkopf 1.226 m");
  const open = picture(scene(null, { trail: { sac: null, path: 0, paved: 0, known: false } })); expect(open).toContain(">T?<"); expect(has(open, "share")).toBe(false);
});
test("a name from the map cannot bring markup along", () => {
  const svg = picture(scene(null, { goals: [{ m: 5000, name: `<img src=x onerror="a()">&` }] })); expect(svg).not.toContain("<img"); expect(svg).toContain("&#60;img");
});
test("flat and very short ways still make a picture", () => {
  const flat = profile.map(([m]) => [m, 520] as [number, number]); sound(picture(scene({ rate: .5, wet: .3 }, { profile: flat, goals: [] })));
  sound(picture({ ...scene(null), profile: [[0, 500], [30, 501]], times: [noon, noon + 60000], goals: [] }));
});
test("decks that touch are one cloud, others start anew", () => {
  const d = (base: number, top: number) => ({ base, top, cover: 1 }); expect(cloudRuns([[d(800, 1200)], [d(900, 1300), d(2000, 2200)], [], [d(900, 1300)]]).map(r => r.at.map(x => x.i))).toEqual([[0, 1], [1], [3]]);
});

const line: Pt[] = Array.from({ length: 101 }, (_, i) => [12.6 + i * .001, 47.76]), shot = (file: string, lon: number, lat = 47.76): Photo => ({ file, title: file, at: [lon, lat], m: 0, deg: 0, thumb: "t", full: "f", w: 1, h: 1 });
test("photos along a way: in walking order, close to it, none twice, no place too often", () => {
  const l = besideWay([shot("c", 12.69), shot("a", 12.62), shot("a", 12.62), shot("far", 12.65, 47.77), shot("b", 12.64, 47.761), ...[1, 2, 3, 4].map(i => shot("town" + i, 12.6 + i * .0001))], line);
  expect(l.map(p => p.file.replace(/\d/, ""))).toEqual(["town", "town", "a", "b", "c"]);
  expect(l.map(p => p.along!)).toEqual([...l.map(p => p.along!)].sort((a, b) => a - b)); expect(l.every(p => p.m <= 250)).toBe(true); expect(l.filter(p => p.file.startsWith("town")).length).toBeLessThanOrEqual(2); expect(l.find(p => p.file === "b")!.m).toBeCloseTo(111, 0);
});
test("asking along a way: few places, rounded, the way back not asked again, one failure is no failure", async () => {
  expect(stands(line).length).toBe(3); expect(stands([...line, ...[...line].reverse()]).length).toBeLessThanOrEqual(4); expect(stands(line)[0].at[0]).toBe(+stands(line)[0].at[0].toFixed(3));
  let n = 0; const flaky = (async () => (n++ ? new Response(JSON.stringify({ query: { pages: [{ title: "File:X.jpg", coordinates: [{ lon: 12.65, lat: 47.76 }], imageinfo: [{ width: 900, height: 600, url: "u", thumburl: "t" }] }] } })) : new Response("", { status: 503 }))) as unknown as typeof fetch;
  expect((await photosAlong(line, undefined, flaky)).map(p => p.title)).toEqual(["X"]); expect(n).toBe(3);
  await expect(photosAlong(line, undefined, (async () => new Response("", { status: 503 })) as unknown as typeof fetch)).rejects.toThrow("503");
});
