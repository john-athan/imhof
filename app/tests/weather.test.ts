import { expect, test } from "bun:test";
import { melts, sky, thickness, weather, type Answer } from "../shared/weather";
import { contours } from "../client/map/contour";

const at = (elevation: number, c: Partial<Answer["current"]> = {}): Answer => ({ elevation, current: { time: "", interval: 900, temperature_2m: 3, precipitation: 0, rain: 0, snowfall: 0, cloud_cover: 40, wind_speed_10m: 10, wind_direction_10m: 270, freezing_level_height: 1500, weather_code: 3, ...c } });
test("snow melts a little below the freezing level", () => { expect(melts(at(500))).toBe(1250); });
test("what falls on the ground overrules the freezing level", () => {
  expect(melts(at(1400, { rain: .3 }))).toBe(1450); expect(melts(at(900, { snowfall: .2 }))).toBe(850); expect(melts(at(900, { snowfall: .2, rain: .1 }))).toBe(1250);
});
test("snow booked as rain near zero is still snow (Rauschberg)", () => {
  expect(melts(at(1331, { rain: .2, weather_code: 71, temperature_2m: -.1 }))).toBe(1250); expect(melts(at(900, { rain: .2, weather_code: 71 }))).toBe(850); expect(melts(at(1400, { rain: .3, weather_code: 61 }))).toBe(1450);
});
test("without a freezing level the temperature tells", () => { expect(Math.round(melts(at(700, { freezing_level_height: null, temperature_2m: -6.5 })))).toBe(-550); });
test("dry stays dry, drizzle shows, a downpour is capped", () => { expect(thickness(.05)).toBe(0); expect(thickness(.2)).toBeGreaterThan(.2); expect(thickness(2)).toBeGreaterThan(thickness(1)); expect(thickness(60)).toBe(1); });
test("a quarter of an hour counts as one, and the middle of the grid speaks", () => {
  const w = weather([...Array(12).fill(at(500)), at(600, { precipitation: .5, rain: .5, weather_code: 61, temperature_2m: -.3 }), ...Array(12).fill(at(500))]);
  expect(w.cells[12].wet).toBeCloseTo(thickness(2)); expect(w).toMatchObject({ sky: "rain", temp: 0, wind: 10, melt: 1250 }); expect(Object.is(w.temp, -0)).toBe(false);
});
test("WMO codes", () => { expect([0, 2, 3, 45, 53, 65, 80, 75, 86, 96].map(sky)).toEqual(["clear", "fair", "cloudy", "fog", "drizzle", "rain", "rain", "snow", "snow", "storm"]); });
test("the snow line is one contour, at its own height", () => {
  const N = 16, h = Float32Array.from({ length: 17 * 17 }, (_, i) => 1000 + (i % 17) * 20); expect(new Set(contours(h, N, 100, 1150).map(c => c.e))).toEqual(new Set([1150])); expect(contours(h, N, 100, 900)).toEqual([]); expect(contours(h, N, 100, 2000)).toEqual([]);
});
