import { expect, test } from "bun:test";
import { sun, lightAt } from "../shared/sun";
import { stateAt, week } from "../shared/hours";
import { decode, dist, lengths, snap, type Pt } from "../shared/geo";
import { coordinates, osmOfTile, fromPhoton } from "../shared/places";
import { Detour, Guide, remaining } from "../shared/nav";
import { bucket, clips, turnOf } from "../shared/voice";
import { climb, fromValhalla, refusal, type Route } from "../shared/routes";
import { contours, encodeTile } from "../client/map/contour";
import { sweep, throwOf } from "../client/map/shadows";
import { areaTiles, keyOf, tileCount } from "../client/map/tiles-math";

test("sun: noon over Lake Bled at the solstices, and night", () => {
  const s = sun(new Date("2026-06-21T11:05:00Z"), 46.368, 14.115);
  expect(s.altitude).toBeCloseTo(67.1, 0); expect(Math.abs(s.azimuth - 180)).toBeLessThan(2);
  expect(sun(new Date("2026-12-21T11:02:00Z"), 46.368, 14.115).altitude).toBeCloseTo(20.2, 0);
  expect(lightAt(sun(new Date("2026-11-24T17:40:00Z"), 46.368, 14.115))).toBe("nacht");
  expect(lightAt(sun(new Date("2026-11-24T11:00:00Z"), 46.368, 14.115))).toBe("mittag");
  expect(lightAt(sun(new Date("2026-11-24T07:15:00Z"), 46.368, 14.115))).toBe("morgen");
});
const at = (s: string) => new Date(s);
test("opening hours", () => {
  const h = "Mo-Fr 08:00-18:30; Sa 09:00-14:00; PH off";
  expect(stateAt(h, at("2026-11-24T10:00:00"))!.open).toBe(true);
  expect(stateAt(h, at("2026-11-24T18:00:00"))!.soon).toBe(true);
  expect(stateAt(h, at("2026-11-24T19:00:00"))!.until!.getHours()).toBe(8);
  expect(stateAt(h, at("2026-11-28T13:00:00"))!.open).toBe(true);
  expect(stateAt(h, at("2026-11-29T13:00:00"))!.open).toBe(false);
  expect(stateAt(h, at("2026-12-25T10:00:00"))!.open).toBe(false);
  expect(stateAt("24/7", at("2026-11-24T03:00:00"))).toEqual({ open: true, until: null, soon: false });
  expect(stateAt("Fr,Sa 20:00-03:00", at("2026-11-28T02:00:00"))!.open).toBe(true);
  expect(stateAt("Fr,Sa 20:00-03:00", at("2026-11-28T04:00:00"))!.open).toBe(false);
  expect(stateAt("Mo-Fr 08:00-12:00,14:00-18:00, Sa 09:00-12:00", at("2026-11-24T13:00:00"))!.open).toBe(false);
  expect(stateAt("Mo-Fr 08:00-12:00,14:00-18:00, Sa 09:00-12:00", at("2026-11-28T10:00:00"))!.open).toBe(true);
  expect(stateAt("Apr-Oct: 10:00-18:00", at("2026-11-24T13:00:00"))!.open).toBe(false);
  const museum = "Mo-Su 09:00-17:00; May 1 off; Nov 1 off; Dec 24,25,31 off; Jan 1 off";
  expect(stateAt(museum, at("2026-11-24T10:00:00"))!.open).toBe(true);
  expect(stateAt(museum, at("2026-12-25T10:00:00"))!.open).toBe(false);
  expect(stateAt(museum, at("2026-12-26T10:00:00"))!.open).toBe(true);
  expect(stateAt("Mo-Fr 08:00-12:00; Dec 24-26 off", at("2026-12-24T10:00:00"))!.open).toBe(false);
  expect(stateAt("sunrise-sunset", at("2026-11-24T13:00:00"))).toBeNull();
  expect(stateAt("Mo-Fr by appointment", at("2026-11-24T13:00:00"))).toBeNull();
  expect(week(h, at("2026-11-24T10:00:00"))![0]).toMatchObject({ day: "Tuesday", today: true });
});
test("search text that is a coordinate", () => {
  expect(coordinates("46.368, 14.115")).toEqual([14.115, 46.368]);
  expect(coordinates("33.8 S 151.2 E")).toEqual([151.2, -33.8]);
  expect(coordinates("Platz der Republik 1")).toBeNull();
});
test("tile ids carry the OSM object", () => { expect(osmOfTile(48186822)).toBe("W4818682"); expect(osmOfTile(undefined)).toBeUndefined(); });
test("photon features become places", () => {
  const p = fromPhoton({ geometry: { coordinates: [13.3, 52.5] }, properties: { osm_type: "N", osm_id: 1, osm_key: "amenity", osm_value: "cafe", name: "Reichstag Café", street: "Platz der Republik", housenumber: "1", city: "Berlin", postcode: "11011", countrycode: "DE" } });
  expect(p).toMatchObject({ kind: "Café", address: "Platz der Republik 1, 11011 Berlin", osm: "N1" });
});
test("polylines and snapping", () => {
  expect(decode("_p~iF~ps|U_ulLnnqC", 5)[1]).toEqual([-120.95, 40.7]);
  const line: Pt[] = [[14.1, 46.4], [14.11, 46.4], [14.11, 46.41]], len = lengths(line), s = snap(line, len, [14.105, 46.4002]);
  expect(s.off).toBeCloseTo(22.2, 0); expect(s.along).toBeCloseTo(dist([14.1, 46.4], [14.105, 46.4]), 0);
});
function route(): Route {
  const line: Pt[] = [[14.1, 46.4], [14.11, 46.4], [14.11, 46.41]], len = lengths(line);
  return { mode: "auto", time: 180, length: len[2], line, len, ferry: false, toll: false, motorway: false, steps: [
    { type: 1, text: "Los", voice: "Nach Osten fahren.", at: 0, length: len[1], time: 70 }, { type: 15, text: "Links abbiegen", voice: "Links abbiegen.", alert: "Links abbiegen.", at: 1, length: len[2] - len[1], time: 110 }, { type: 4, text: "Ziel", voice: "Du bist da.", at: 2, length: 0, time: 0 }] };
}
test("a drive: announced early, at the turn, at the end, each once", () => {
  const g = new Guide(route()), said: string[] = []; let p: any;
  const go = (at: Pt) => { p = g.update({ at, acc: 5, speed: 12, heading: null, time: 0 }); said.push(...p.say); };
  for (let i = 0; i <= 100; i += 2) go([14.1 + i / 10000, 46.4]);
  for (let i = 0; i <= 100; i += 1) go([14.11, 46.4 + i / 10000]);
  expect(said[0]).toMatch(/^in-\d+-left$/); expect(said.filter(s => s === "now-left").length).toBe(1);
  expect(said.filter(s => /^in-\d+-left$/.test(s)).length).toBe(1); expect(said.filter(s => /^in-\d+-end$/.test(s)).length).toBe(1);
  expect(said.filter(s => s === "arrive").length).toBe(1); for (const s of said) expect(clips()[s]).toBeString();
  expect(p.arrived).toBe(true); expect(p.left).toBeLessThan(25);
});
test("leaving the route is noticed on the third fix, not the first", () => {
  const g = new Guide(route()), f = (at: Pt) => g.update({ at, acc: 5, speed: 10, heading: 180, time: 0 });
  f([14.102, 46.4]); expect(f([14.103, 46.399]).off).toBe(false); f([14.103, 46.398]); expect(f([14.103, 46.397]).off).toBe(true);
});
test("climb ignores noise", () => { expect(climb([[0, 500], [10, 502], [20, 500], [30, 550], [40, 520]])).toEqual({ up: 50, down: 30 }); });
test("contours: a cone gives closed rings, and the tile is written", () => {
  const N = 32, h = new Float32Array(33 * 33); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) h[j * 33 + i] = 1000 - Math.hypot(i - 16, j - 16) * 20;
  const c = contours(h, N, 100).filter(x => x.e === 800 || x.e === 900); expect(c.length).toBe(2);
  for (const { line } of c) { expect(line[0]).toBeCloseTo(line[line.length - 2], 3); expect(line[1]).toBeCloseTo(line[line.length - 1], 3); }
  expect(encodeTile(c, N, 500).length).toBeGreaterThan(100);
});
test("shadows fall away from the sun, longer when it is low", () => {
  const [x, y] = throwOf({ altitude: 45, azimuth: 180 }, 20)!; expect(x).toBeCloseTo(0); expect(y).toBeCloseTo(20);
  expect(throwOf({ altitude: 1, azimuth: 100 }, 20)).toBeNull();
  expect(sweep([[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]], 0, 2).length).toBe(3);
});
test("offline map estimates stay small at world zoom and wrap longitudes across the date line", () => {
  expect(tileCount([-180,-85,180,85])).toBeGreaterThan(300_000_000);
  expect(()=>areaTiles([-180,-85,180,85], "v", "d")).toThrow(RangeError);
  expect(tileCount([0,5,10,3])).toBe(Infinity);
  expect(tileCount([NaN,0,1,1])).toBe(Infinity);
  for (const box of [[13.95,46.3,14.25,46.5],[179.99,48,180.01,48.02],[179.99,48,-179.99,48.02],[-180.01,48,-179.99,48.02]]) {
    const b = box as [number,number,number,number];
    const tiles = areaTiles(b, "v/{z}/{x}/{y}", "d/{z}/{x}/{y}");
    expect(tileCount(b)).toBe(tiles.length);
    expect(tiles.length).toBe(new Set(tiles).size);
    expect(tiles.some(url=>url.includes("/14/"))).toBe(true);
    expect(tiles.every(url=>{
      const [,z,x,y] = url.split("/").map(Number);
      return x >= 0 && x < 2 ** z && y >= 0 && y < 2 ** z;
    })).toBe(true);
  }
});

test("saved areas: whole pyramid, build date ignored", () => {
  const t = areaTiles([13.95, 46.3, 14.25, 46.5], "https://x/planet/20261122_pt/{z}/{x}/{y}.pbf", "https://d/{z}/{x}/{y}.webp");
  expect(t.filter(u => u.includes("/14/")).length).toBeGreaterThan(150); expect(t[0]).toContain("/0/0/0.pbf");
  expect(keyOf("https://x/planet/20261122_pt/1/0/0.pbf")).toBe("https://x/planet/-/1/0/0.pbf");
});
test("every turn the router can name is recorded", () => {
  const c = clips(); for (let t = 0; t <= 45; t++) for (const e of [undefined, 1, 6, 9]) { const k = turnOf(t, e); if (k) for (const p of ["now", "then", "in-50", "in-1500"]) expect(c[`${p}-${k}`]).toBeString(); }
  expect(bucket(260)).toBe(300); expect(bucket(48)).toBe(50); expect(bucket(9000)).toBe(1500);
});
test("rerouting keeps the stops still ahead, and only those", () => {
  const r = { ...route(), ends: [400, 900, 1500] }, t: Pt[] = [[1, 1], [2, 2], [3, 3]];
  expect(remaining(r, t, 100)).toEqual(t); expect(remaining(r, t, 500)).toEqual(t.slice(1)); expect(remaining(r, t, 1490)).toEqual(t.slice(2));
  expect(remaining(r, t, 390)).toEqual(t.slice(1)); // standing at a stop counts as having been there
  expect(remaining(r, t, 9999)).toEqual(t.slice(2)); // the destination always stays
});
test("a route knows where each leg ends", () => {
  const leg = (shape: string) => ({ shape, maneuvers: [{ type: 1, instruction: "x", begin_shape_index: 0, length: 1, time: 1 }] });
  const r = fromValhalla({ legs: [leg("_p~iF~ps|U_ulLnnqC"), leg("_ulLnnqC_mqNvxq`@")], summary: { time: 2, length: 2 } }, "auto");
  expect(r.ends!.length).toBe(2); expect(r.ends![1]).toBeCloseTo(r.len[r.len.length - 1], 3); expect(r.ends![0]).toBeLessThan(r.ends![1]);
});
test("setting off far from a turn is silent; close to one, the turn is all that is said", () => {
  const f = (at: Pt) => new Guide(route()).update({ at, acc: 5, speed: 3, heading: 90, time: 0 }).say;
  expect(f([14.1, 46.4])).toEqual([]); expect(f([14.1098, 46.4])).toEqual(["now-left"]);
});
test("a detour asks once, says when it failed, tries again later, and ends when back on the line", async () => {
  let asked = 0, fail = true, done: string[] = []; const d = new Detour(async () => { asked++; if (fail) throw new Error("offline"); return "new"; }, r => done.push(r));
  await d.update(true, 0); expect([asked, d.state]).toEqual([1, "failed"]);
  await d.update(true, 3000); expect(asked).toBe(1);
  await d.update(true, 9000); expect([asked, d.state]).toEqual([2, "failed"]);
  expect(d.update(false, 9500)).toBeInstanceOf(Promise); expect(d.state).toBe("none");
  fail = false; await d.update(true, 10000); expect([asked, d.state, done.length]).toEqual([3, "none", 1]);
  let free!: (v: string) => void; const slow = new Detour(() => new Promise<string>(ok => (free = ok)), r => done.push(r)); const p = slow.update(true, 0);
  expect(slow.state).toBe("asking"); slow.update(true, 20000); slow.update(false, 21000); free("late"); await p;
  expect(done.length).toBe(1); // back on the line before the answer came: the old route stands
});
test("a refusal says what the limit is", () => {
  expect(refusal({ error_code: 154, error: "Path distance exceeds the max distance limit: 150000 meters" }, "bicycle")).toBe("The server only calculates bicycle routes up to 150 km as the crow flies.");
  expect(refusal({ error_code: 442 }, "auto")).toBe("There is no way to get there."); expect(refusal(null, "auto")).toContain("not answering right now");
});
