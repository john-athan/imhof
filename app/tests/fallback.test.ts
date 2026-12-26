// What the app does when a service does not answer: places and roads out of four real map tiles around Kochel am See.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { along, readTile } from "../shared/tile";
import { addressAt, fold, lookUp, ofKind, sheet } from "../shared/atlas";
import { tagsOf, weave, type Tile } from "../shared/router/weave";
import { NoWay, Router, routes } from "../shared/router";
import { every, steepest } from "../shared/hike";
import { dist, lengths, type Pt } from "../shared/geo";
import { setLang } from "../shared/i18n";

const raw = (x: number, y: number): Uint8Array => new Uint8Array(readFileSync(`${import.meta.dir}/tiles/14-${x}-${y}.pbf`));
const tiles: Tile[] = [[8708, 5717], [8708, 5718], [8709, 5717], [8709, 5718]].map(([x, y]) => ({ z: 14, x, y, b: raw(x, y) }));
setLang("de"); const sheets = tiles.map(t => sheet(t.b, t.z, t.x, t.y)); setLang("en"); const KOCHEL: Pt = [11.361, 47.659];

test("a tile is read, a broken one is refused", () => {
  const l = readTile(raw(8708, 5718), n => n === "place" || n === "transportation"); expect(Object.keys(l).sort()).toEqual(["place", "transportation"]); expect(l.place.extent).toBe(4096);
  expect(l.place.features.map(f => f.props.name)).toContain("Kochel am See"); expect(l.transportation.features.every(f => f.parts.every(p => p.length > 1))).toBe(true);
  expect(() => readTile(raw(8708, 5718).slice(0, 9000), () => true)).toThrow();
});
test("tiles around a point and along a line, the nearest first", () => {
  expect(along([KOCHEL], 0, 14)).toEqual([{ z: 14, x: 8709, y: 5718 }]); const l = along([KOCHEL, [11.45, 47.62]], 500, 14); expect(l.length).toBeGreaterThan(5); expect(l.length).toBeLessThan(40); expect(l[0].z).toBe(14);
  expect(along([[-180, 0], [180, 0]], 100000, 14)).toEqual([]);
});
test("spelling does not matter", () => { for (const [a, b] of [["Bahnhofstr.", "bahnhofstraße"], ["Mueller", "Müller"], ["Großweil", "grossweil"], ["Café", "cafe"]]) expect(fold(a)).toBe(fold(b)); });
test("a place is found by name, by kind and by the town it is in", () => {
  const first = (q: string) => lookUp(q, KOCHEL, sheets)[0]; expect(first("kochel am see")).toMatchObject({ name: "Kochel am See", key: "place" }); expect(first("aspenst")).toMatchObject({ name: "Aspenstein", value: "peak" });
  expect(first("franz marc museum").value).toBe("museum"); expect(first("Museum Kochel")?.name).toContain("Marc"); expect(first("Badstr")).toMatchObject({ name: "Badstraße", key: "highway", address: "Kochel am See" }); expect(lookUp("xyzzy", KOCHEL, sheets)).toEqual([]);
  expect(first("franz marc museum").osm).toMatch(/^[NWR]\d+$/);
});
test("everything of a kind, car parks without a name too", () => { const l = ofKind(["amenity:parking"], KOCHEL, 3, sheets); expect(l.length).toBeGreaterThan(5); expect(l.every((p, i) => !i || dist(KOCHEL, p.at) >= dist(KOCHEL, l[i - 1].at))).toBe(true); expect(ofKind(["natural:peak"], KOCHEL, 3, sheets).map(p => p.name)).toContain("Aspenstein"); });
test("a point gets a street and a town", () => { const s = lookUp("Badstraße", KOCHEL, sheets)[0]; expect(addressAt(s.at, sheets)).toMatchObject({ address: "Kochel am See" }); expect(addressAt([12, 48], sheets)).toBeNull(); });

test("what a tile says about a road, as OpenStreetMap would", () => {
  expect(tagsOf({ class: "minor" })).toEqual({ highway: "unclassified" }); expect(tagsOf({ class: "motorway", ramp: 1, oneway: 1 })).toEqual({ highway: "motorway_link", oneway: "yes" }); expect(tagsOf({ class: "path", subclass: "steps" })).toEqual({ highway: "steps" });
  for (const c of ["rail", "transit", "minor_construction", "aerialway"]) expect(tagsOf({ class: c })).toBeNull();
});
test("the drawn roads join up, over the edge of a tile as well", () => {
  const r = new Router(weave(tiles)!), a = lookUp("Badstraße", KOCHEL, sheets)[0].at, b = lookUp("Franz Marc Museum", KOCHEL, sheets)[0].at, walk = routes(r, [a, b], "pedestrian", {}, undefined, 0)[0], crow = dist(a, b);
  expect(walk.length).toBeGreaterThan(crow); expect(walk.length).toBeLessThan(crow * 2.2); const gap = lengths(walk.line as Pt[]).map((x, i, l) => (i ? x - l[i - 1] : 0)); expect(Math.max(...gap)).toBeLessThan(600); expect(walk.steps.length).toBeGreaterThan(1);
  const car = routes(r, [a, b], "auto", {}, undefined, 0)[0]; expect(car.time).toBeLessThan(walk.time / 3); expect(() => routes(r, [a, [11.6, 47.9]], "auto")).toThrow(NoWay); expect(weave([])).toBeNull();
});
test("steepness and points along a way", () => {
  expect(steepest([[0, 0], [100, 10], [200, 80], [300, 150], [400, 150]])).toBeCloseTo(.7, 1); expect(steepest([[0, 0], [90, 60]])).toBe(0);
  const line: Pt[] = Array.from({ length: 11 }, (_, i) => [11 + i * .001, 47]), e = every(line, lengths(line), 200); expect(e[0]).toBe(line[0]); expect(e[e.length - 1]).toBe(line[10]); expect(e.length).toBe(5);
});
