import { expect, test } from "bun:test";
import * as H from "../shared/hike";
import { pace } from "../shared/ahead";
import { cost } from "../shared/router/cost";
import { FOOT } from "../shared/router/format";
import { drive, type Route } from "../shared/routes";
import { lengths, type Pt } from "../shared/geo";
import type { Place } from "../shared/places";

const M: Pt = [11.7, 47.68], east = (m: number, n = 0): Pt => [M[0] + m / (111320 * Math.cos(M[1] * Math.PI / 180)), M[1] + n / 110574];
const place = (id: string, at: Pt, value = "peak", name = id): Place => ({ id, name, kind: value, value, address: "", at });
const route = (line: Pt[]): Route => { const len = lengths(line), l = len[len.length - 1]; return { mode: "pedestrian", time: l / 1.4, length: l, line, len, steps: [{ kind: "straight", text: "", at: 0, length: l, time: l / 1.4 } as any], ferry: false, toll: false, motorway: false } as Route; };
/** A hill 800 m high, 3 km to the east. */
const hill = (p: Pt) => { const x = (p[0] - M[0]) * 111320 * Math.cos(M[1] * Math.PI / 180), y = (p[1] - M[1]) * 110574; return 700 + Math.max(0, 800 - Math.hypot(x - 3000, y) * .3); };

test("a stronger walker is faster on the same hill and may walk harder trails", () => {
  const p = [[0, 700], [1500, 1000], [3000, 1300], [4500, 1000], [6000, 700]] as [number, number][], t = H.LEVELS.map(v => pace(p, 0, true, v).at(-1)!);
  for (let i = 1; i < 4; i++) { expect(t[i]).toBeLessThan(t[i - 1]); expect(H.LEVELS[i].sac).toBeGreaterThan(H.LEVELS[i - 1].sac); }
  expect(pace(p, 9e9, true).at(-1)).toBeCloseTo(9e9); // without a tempo the router still has the last word
});
test("the server is told the hardest trail, and nobody else's routes change", async () => {
  const sent: any[] = [], f = (async (_: any, o: any) => { sent.push(JSON.parse(o?.body ?? decodeURIComponent(String(_).split("json=")[1]))); throw new Error("enough"); }) as any;
  await drive([M, east(900)], "pedestrian", { hard: 2 }, undefined, undefined, f).catch(() => {}); await drive([M, east(900)], "pedestrian", {}, undefined, undefined, f).catch(() => {});
  expect(sent.map(x => x.costing_options.pedestrian.max_hiking_difficulty)).toEqual([2, 4]);
});
test("a plan fits when it takes a little less, never when it takes much more", () => {
  expect(H.fits(3.8 * 3600, 4)).toBe(1); expect(H.fits(4.5 * 3600, 4)).toBe(0); expect(H.fits(3600, 4)).toBe(0); expect(H.fits(4.2 * 3600, 4)).toBeGreaterThan(.5); expect(H.fits(2.4 * 3600, 4)).toBeGreaterThan(0);
});
test("hills are searched, plains are not, and nothing outside the drive", () => {
  const w = { hours: 4, level: 1, drive: 45 }, far = (p: Pt) => hill([p[0] - .2, p[1]]), got = H.areas(M, w, far, p => p[0] > M[0], 2);
  expect(got.length).toBeGreaterThan(0); expect(got.every(p => p[0] > M[0])).toBe(true); expect(Math.abs(got[0][0] - M[0] - .24)).toBeLessThan(.12);
  expect(H.areas(M, w, far, () => true, 3, got).some(p => p[0] === got[0][0] && p[1] === got[0][1])).toBe(false);
});
test("a ring tells inside from outside", () => { const r: Pt[] = [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]; expect(H.inside(r, [1, 1])).toBe(true); expect(H.inside(r, [3, 1])).toBe(false); });
test("a hikers' car park comes before a nameless one, a supermarket's is never used", () => {
  const k = (n: string) => H.parkable(place("x", M, "parking", n)); expect(k("Wanderparkplatz Hirschberg")).toBe(1); expect(k("Parkplatz")).toBeGreaterThan(0); for (const n of ["Lidl", "P+R", "Tiefgarage", "Behindertenparkplätze", "Schulparkplatz", "Besucherparkplatz"]) expect(k(n), n).toBe(0);
});
test("plans pair a start with goals in reach, in a round where three points make one", () => {
  const top = place("top", east(3000)), hut = place("hut", east(2400, 1500), "alpine_hut"), away = place("away", east(30000)), w = { hours: 7, level: 1, drive: 30 };
  const l = H.plans([{ place: place("P", M, "parking", "Wanderparkplatz"), at: M }, { place: place("L", M, "parking", "Lidl"), at: M }], [top, hut, away].map(p => ({ p, w: H.worth(p, hill) })), w, hill);
  expect(l.length).toBeGreaterThan(0); expect(l.every(x => x.park!.id === "P")).toBe(true); expect(l.flatMap(x => x.goals).some(g => g.id === "away")).toBe(false); expect(l.some(x => x.goals.length === 2)).toBe(true);
  const d = H.different(l, 5); expect(new Set(d.flatMap(x => x.goals.map(g => g.name))).size).toBe(d.flatMap(x => x.goals).length); expect(H.different(l, 5, new Set(["top", "hut"]))).toHaveLength(0);
});
test("a summit that stands out is worth more than a bump on a ridge", () => { expect(H.worth(place("a", east(3000)), hill)).toBeGreaterThan(H.worth(place("b", east(-9000)), hill)); });
test("two ways make a round when they part, and the stop between them is kept", () => {
  const up = route([M, east(1000), east(2000)]), other = route([east(2000), east(2000, 900), east(1000, 900), east(0, 900), M]), same = route([east(2000), east(1000), M]);
  const r = H.round([up], [same, other]); expect(r.loop).toBeGreaterThan(.7); expect(r.route.ends).toHaveLength(2); expect(r.route.ends![0]).toBeCloseTo(up.length); expect(r.route.length).toBeCloseTo(up.length + other.length); expect(r.route.steps[1].at).toBe(2);
  expect(H.round([up], [same]).loop).toBeLessThan(.1); expect(H.once(H.join(up, same))).toBeLessThan(.25); expect(H.once(r.route)).toBeGreaterThan(.7);
});
test("what lies underfoot: shares, and the hardest trail unless it is a few metres", () => {
  expect(H.underfoot([{ length: 3, use: "path", sac_scale: 2 }, { length: 1, use: "road", surface: "paved_smooth" }])).toEqual({ path: .75, paved: .25, sac: 2 }); expect(H.underfoot([{ length: 3, sac_scale: 1 }, { length: .01, sac_scale: 4 }]).sac).toBe(1); expect(H.underfoot([{ length: .5, sac_scale: 5 }, { length: 9 }]).sac).toBe(5);
});
test("deep snow and storms cost the easy walker more", () => {
  const a = { wet: 0, snow: 40, gusts: 0, temp: 0, code: 0 }; expect(H.spoil(a, 0)).toBeGreaterThan(H.spoil(a, 3)); expect(H.spoil(null, 1)).toBe(0); expect(H.spoil({ ...a, snow: 0, gusts: 95, code: 95 }, 1)).toBeGreaterThan(30);
});
test("too late for the light means tomorrow at eight, a summer noon means now", () => {
  const w = { hours: 5, level: 1, drive: 60 }, d = H.firstStart(new Date("2026-12-26T14:00:00Z"), M, w)!; expect(d.getHours()).toBe(8); expect(d.getTime()).toBeGreaterThan(Date.parse("2026-12-26T20:00:00Z")); expect(H.firstStart(new Date("2026-06-20T08:00:00Z"), M, w)).toBeNull();
  const s = H.edge(new Date("2026-12-26T11:00:00Z"), M, true)!; expect(Math.abs(s.getTime() - Date.parse("2026-12-26T15:27:00Z"))).toBeLessThan(12 * 60000);
});
test("the hours of a walk become one line of weather", () => { expect(H.airOf({ temperature_2m: [-3.2, 1.4], precipitation: [.4, null], snow_depth: [.21, .22], wind_gusts_10m: [30, 44.4], weather_code: [3, 71] })).toEqual({ wet: .4, snow: 22, gusts: 44, temp: 1, code: 71 }); });
test("the phone's own router keeps to the wanted difficulty, and leaves T4 alone because it cannot tell it from T6", () => {
  const way = (hard: number) => (hard << 28) | FOOT; for (const [wish, open] of [[1, [0]], [2, [0, 1]], [3, [0, 1, 2]], [4, [0, 1, 2]]] as [number, number[]][]) for (let h = 0; h < 4; h++) expect(Number.isFinite(cost(way(h), 1000, "pedestrian", { hard: wish })), `T${wish} on ${h}`).toBe(open.includes(h));
});
test("the question to the server stays within its ten places, and what it says decides", async () => {
  const goals = Array.from({ length: 20 }, (_, i) => ({ p: place("g" + i, east(1500 + i * 150, i * 400)), w: 1 - i / 40 })), parks = Array.from({ length: 9 }, (_, i) => ({ place: place("P" + i, east(i * 1200), "parking", "Wanderparkplatz " + i), at: east(i * 1200) })), w = { hours: 5, level: 1, drive: 30 };
  const c = H.shortlist(parks, goals, w, hill); expect(c.starts.length).toBeGreaterThan(0); expect(c.starts.length + c.goals.length).toBeLessThanOrEqual(10);
  expect(H.plans(c.starts, c.goals, w, hill, () => null)).toHaveLength(0); expect(H.plans(c.starts, c.goals, w, hill, () => 40000)).toHaveLength(0);
  const f = (async (_: any, o: any) => { const n = JSON.parse(o.body).targets.length; return new Response(JSON.stringify({ sources_to_targets: Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, k) => ({ distance: i === 1 ? null : Math.abs(i - k) }))) })); }) as any;
  const at = [M, east(500), east(900)], ways = await H.trails(at, 2, undefined, f); expect(ways(at[0], at[2])).toBe(2000); expect(ways(at[1], at[2])).toBeNull();
});
