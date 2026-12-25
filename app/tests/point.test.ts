import { afterEach, expect, test } from "bun:test";
import { air, articles, beside, credit, days, eighth, horizon, lie, photos, photosOf, plain, sunshine, whereabouts } from "../shared/point";
import { atPoint } from "../shared/places";
import { setLang } from "../shared/i18n";
import type { Pt } from "../shared/geo";

afterEach(() => setLang("en"));
const AT: Pt = [12.69, 47.73], reply = (x: any, seen: string[] = []) => (async (u: any) => { seen.push(String(u)); return new Response(JSON.stringify(x)); }) as unknown as typeof fetch;
const page = (title: string, lon: number, lat: number, width = 3000, thumb = `https://thumb.wikimedia.org/a/${title}/330px-${title}`) => ({ title: "File:" + title, coordinates: [{ lat, lon }], imageinfo: [{ width, height: 2000, url: `https://upload.wikimedia.org/a/${title}`, thumburl: thumb }] });

test("a slope: how steep, and the way water would run", () => {
  const plane = (east: number, south: number) => [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => 1000 + (x * east + y * south) * 20));
  expect(lie(plane(0, 0), 20)).toMatchObject({ e: 1000, slope: 0 });
  const west = lie(plane(1, 0), 20); expect(west.slope).toBeCloseTo(45); expect(west.facing).toBeCloseTo(270);
  expect(lie(plane(0, 1), 20).facing % 360).toBeCloseTo(0); expect(lie(plane(0, -1), 20).facing).toBeCloseTo(180); expect(lie(plane(-1, 0), 20).facing).toBeCloseTo(90);
  expect([0, 44, 91, 337, 359, -90].map(eighth)).toEqual([0, 1, 2, 7, 0, 6]);
});
test("a wall to the south hides the winter sun, and only the summer sun clears it", () => {
  const flat = () => 500, wall = (p: Pt) => (p[1] < AT[1] - .008 && p[1] > AT[1] - .03 ? 1100 : 500), long = (l: [number, number][]) => l.reduce((n, x) => n + x[1] - x[0], 0) / 3600000;
  expect(horizon(flat, AT, 500, 180)).toBeLessThan(.1); expect(horizon(wall, AT, 500, 180)).toBeGreaterThan(25); expect(horizon(wall, AT, 500, 0)).toBeLessThan(.1);
  const winter = new Date(2026, 11, 21), summer = new Date(2026, 5, 21);
  expect(long(sunshine(flat, AT, 500, winter))).toBeGreaterThan(7.5); expect(long(sunshine(flat, AT, 500, winter))).toBeLessThan(9);
  expect(long(sunshine(wall, AT, 500, winter))).toBeLessThan(3); expect(long(sunshine(wall, AT, 500, summer))).toBeGreaterThan(14);
  expect(beside(AT, 90, 1000)[0]).toBeGreaterThan(AT[0]); expect(beside(AT, 0, 1000)[1]).toBeGreaterThan(AT[1]);
});
test("the air at a point, also when half of it is missing", () => {
  const a = air({ temperature_2m: -2.6, weather_code: 71, wind_speed_10m: 9, wind_gusts_10m: 52.9, wind_direction_10m: 249, relative_humidity_2m: 100, freezing_level_height: 1350, snow_depth: .08, visibility: 1180 }, 1450, { e: 700, v: { temperature_2m: 1, dew_point_2m: 0 } });
  expect(a).toMatchObject({ temp: -3, gusts: 53, melt: 1100, snow: .08, sight: 1180 }); expect(eighth(a.from)).toBe(6);
  expect(air({}, 500, { e: 500, v: {} })).toMatchObject({ temp: 0, snow: null, sight: null, cloud: null });
  expect(days({ time: ["2026-12-25"], weather_code: [71], temperature_2m_max: [-.2], temperature_2m_min: [-2.8], precipitation_sum: [40.7], snowfall_sum: [3.01] })).toMatchObject([{ day: "2026-12-25", max: 0, min: -3, rain: 41, snow: 3 }]);
});
test("photos: nearest first, with their own position, and a larger picture that exists", () => {
  const l = photosOf({ query: { pages: [page("Far_view.jpg", 12.7, 47.74), page("Near.jpg", 12.6901, 47.73), page("Small.jpg", 12.691, 47.73, 800), { title: "File:Nowhere.jpg", imageinfo: [{ thumburl: "x" }] }, { title: "File:Broken.jpg", coordinates: [{ lat: 1, lon: 1 }] }] } }, AT);
  expect(l.map(p => p.title)).toEqual(["Near", "Small", "Far view"]); expect(l[2].at).toEqual([12.7, 47.74]);
  expect(l[0].full).toBe("https://thumb.wikimedia.org/a/Near.jpg/1280px-Near.jpg"); expect(l[1].full).toBe("https://upload.wikimedia.org/a/Small.jpg");
  expect(photosOf({}, AT)).toEqual([]);
});
test("asking around: only photographs, in the language of the app, and nothing found is no error", async () => {
  const seen: string[] = []; setLang("de"); await photos(AT, undefined, reply({ query: { pages: [] } }, seen));
  expect(new URL(seen[0]).searchParams.get("gsrsearch")).toBe("filemime:image/jpeg nearcoord:3km,47.73000,12.69000 boost-nearcoord:3km,47.73000,12.69000");
  expect(await articles(AT, undefined, reply({ query: { geosearch: [{ title: "Hoher Göll", dist: 12 }] } }, seen))).toEqual([{ title: "Hoher Göll", m: 12, url: "https://de.wikipedia.org/wiki/Hoher_G%C3%B6ll" }]);
  expect(await articles(AT, undefined, reply({}))).toEqual([]);
  expect(await whereabouts(AT, undefined, reply({ address: { road: "Lahnersteig", village: "Ruhpolding", county: "Landkreis Traunstein", state: "Bayern", country: "Deutschland" } }))).toEqual({ way: "Lahnersteig", area: "Ruhpolding, Landkreis Traunstein, Bayern" });
  expect(await whereabouts(AT, undefined, reply({ error: "Unable to geocode" }))).toBeNull();
});
test("credits are text, whatever markup Commons sends", async () => {
  expect(plain('<b><a href="//x">Thomas Wolf</a></b>, <small>M&uuml;ller &amp; S&#246;hne</small><style>.a{}</style>')).toBe("Thomas Wolf, M&uuml;ller & Söhne"); expect(plain(undefined)).toBe("");
  const m = (value: string) => ({ value });
  expect(await credit("File:A.jpg", reply({ query: { pages: [{ imageinfo: [{ extmetadata: { Artist: m("<a>Ann</a>"), LicenseShortName: m("CC BY 2.0"), DateTimeOriginal: m("2013-12-08 16:40:11"), ImageDescription: m("A <i>view</i>") } }] }] } }))).toEqual({ by: "Ann", licence: "CC BY 2.0", taken: "2013-12-08", text: "A view" });
  expect(await credit("File:B.jpg", reply({}))).toEqual({ by: "", licence: "", taken: "", text: "" });
});
test("a dropped pin is named in the language of the app", () => { expect(atPoint(AT).name).toBe("Marked point"); setLang("de"); expect(atPoint(AT).name).toBe("Markierter Punkt"); });
