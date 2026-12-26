import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setLang } from "../shared/i18n";
import { NoWay, Region, Router, routes, type Travel, type Wish } from "../shared/router";
import { decodeTopo, encodeTopo, In, Out, reversed } from "../shared/router/format";
import { attrOf, barrierOf } from "../shared/router/tags";
import { fileSource } from "../tools/graph/try";
import type { Pt } from "../shared/geo";

/* ---- a little OSM file, written by hand ---- */
type N = { id: number; x: number; y: number; t?: Record<string, string> }; type Wy = { id: number; r: number[]; t: Record<string, string> }; type Rl = { id: number; from: number; via: number; to: number; kind: string; t?: Record<string, string> };
const LAT = 46.3, LON = 14.1, S = 0.001; // one unit: 111 m north, 77 m east
const at = (x: number, y: number): Pt => [LON + x * S, LAT + y * S];
const msg = (...f: [number, number | Uint8Array][]) => { const o = new Out(); for (const [k, v] of f) { if (typeof v === "number") { o.u(k * 8); o.u(v); } else { o.u(k * 8 + 2); o.u(v.length); for (const b of v) o.byte(b); } } return o.done(); };
const pack = (v: number[], z = false) => { const o = new Out(); for (const x of v) z ? o.z(x) : o.u(x); return o.done(); }, delta = (v: number[]) => v.map((x, i) => x - (i ? v[i - 1] : 0)), utf = (s: string) => new TextEncoder().encode(s);
function pbf(nodes: N[], ways: Wy[], rels: Rl[]): Uint8Array {
  const st = [""], si = (s: string) => { let i = st.indexOf(s, 1); if (i < 0) i = st.push(s) - 1; return i; }; nodes.sort((a, b) => a.id - b.id);
  const kv = nodes.flatMap(n => [...Object.entries(n.t ?? {}).flatMap(([k, v]) => [si(k), si(v)]), 0]);
  const dense = msg([1, pack(delta(nodes.map(n => n.id)), true)], [8, pack(delta(nodes.map(n => Math.round((LAT + n.y * S) * 1e7))), true)], [9, pack(delta(nodes.map(n => Math.round((LON + n.x * S) * 1e7))), true)], [10, pack(kv)]);
  const w = ways.map(x => msg([1, x.id], [2, pack(Object.keys(x.t).map(si))], [3, pack(Object.values(x.t).map(si))], [8, pack(delta(x.r), true)]));
  const r = rels.map(x => { const t: Record<string, string> = { type: "restriction", restriction: x.kind, ...x.t }; return msg([1, x.id], [2, pack(Object.keys(t).map(si))], [3, pack(Object.values(t).map(si))], [8, pack([si("from"), si("via"), si("to")])], [9, pack(delta([x.from, x.via, x.to]), true)], [10, pack([1, 0, 1])]); });
  const strings = () => msg(...st.map(s => [1, utf(s)] as [number, Uint8Array]));
  const block = msg([1, strings()], [2, msg([2, dense])], [2, msg(...w.map(b => [3, b] as [number, Uint8Array]))], [2, msg(...r.map(b => [4, b] as [number, Uint8Array]))]);
  const blob = msg([1, block]), head = msg([1, utf("OSMData")], [3, blob.length]), out = new Uint8Array(4 + head.length + blob.length); new DataView(out.buffer).setUint32(0, head.length); out.set(head, 4); out.set(blob, 4 + head.length); return out;
}
const dir = mkdtempSync(join(tmpdir(), "imhof-")); afterAll(() => rmSync(dir, { recursive: true, force: true })); let k = 0;
function town(nodes: N[], ways: Wy[], rels: Rl[] = []): Router {
  // a spur of roads far away keeps islands from being cut off in so small a town
  const pad: N[] = [], pw: Wy[] = [], p0 = nodes[0]; for (let i = 0; i < 140; i++) { pad.push({ id: 10000 + i, x: p0.x - 20 - i * .2, y: p0.y - 40 }); } pw.push({ id: 9000, r: [p0.id, 10000], t: { highway: "residential" } }); for (let i = 1; i < 140; i++) pw.push({ id: 9000 + i, r: [9999 + i, 10000 + i], t: { highway: "residential" } });
  const src = join(dir, `t${k}.pbf`), out = join(dir, `t${k++}.imr`); writeFileSync(src, pbf([...nodes, ...pad], [...ways, ...pw], rels));
  const p = Bun.spawnSync(["bun", join(import.meta.dir, "../tools/graph/build.ts"), out, "Test", "13.5,45.8,14.5,46.8", src]); if (p.exitCode) throw new Error(p.stderr.toString());
  return new Router(new Region(fileSource(out)));
}
const go = (r: Router, a: Pt, b: Pt, t: Travel = "auto", w: Wish = {}) => routes(r, [a, b], t, w, undefined, 0)[0];
/*   3 --- 4 --- 5      a block, 400 m wide; 1-2 is the street below
     |     |     |
     1 --- 2 --- 6 */
const grid: N[] = [{ id: 1, x: 0, y: 0 }, { id: 2, x: 4, y: 0 }, { id: 3, x: 0, y: 4 }, { id: 4, x: 4, y: 4 }, { id: 5, x: 8, y: 4 }, { id: 6, x: 8, y: 0 }];
const st = (id: number, r: number[], name: string, t: Record<string, string> = {}): Wy => ({ id, r, t: { highway: "residential", name, ...t } });
const block = (over: Record<number, Record<string, string>> = {}) => [st(1, [1, 2], "Untere", over[1]), st(2, [2, 6], "Untere", over[2]), st(3, [3, 4], "Obere", over[3]), st(4, [4, 5], "Obere", over[4]), st(5, [1, 3], "West", over[5]), st(6, [2, 4], "Mitte", over[6]), st(7, [6, 5], "Ost", over[7])];

test("the shortest way, with its turns", () => {
  const x = go(town(grid, block()), at(1, 0), at(4, 3)); expect(x.length).toBeCloseTo(3 * 77 + 3 * 111.2, -1);
  expect(x.steps.map(s => s.type)).toEqual([1, 15, 4]); expect(x.steps[1].text).toBe("Turn left onto Mitte"); expect(x.steps[0].length).toBeCloseTo(231, -1); expect(x.line[0][0]).toBeCloseTo(14.101, 4); expect(x.ends!.length).toBe(1);
});
test("a one-way street is driven one way, walked both ways, and cycled against where a sign allows it", () => {
  const r = town(grid, block({ 6: { oneway: "yes" } })), up = go(r, at(4, .5), at(4, 3.5)), down = go(r, at(4, 3.5), at(4, .5));
  expect(up.length).toBeLessThan(400); expect(down.length).toBeGreaterThan(900); expect(go(r, at(4, 3.5), at(4, .5), "pedestrian").length).toBeLessThan(400); expect(go(r, at(4, 3.5), at(4, .5), "bicycle").length).toBeGreaterThan(900);
  const c = town(grid, block({ 6: { oneway: "yes", "oneway:bicycle": "no" } })); expect(go(c, at(4, 3.5), at(4, .5), "bicycle").length).toBeLessThan(400);
});
test("forbidden turns and commanded turns", () => {
  const no = town(grid, block(), [{ id: 1, from: 1, via: 2, to: 6, kind: "no_left_turn" }]), x = go(no, at(1, 0), at(4, 3)); expect(x.length).toBeGreaterThan(800); expect(go(no, at(1, 0), at(4, 3), "pedestrian").length).toBeLessThan(600);
  const only = town(grid, block(), [{ id: 1, from: 1, via: 2, to: 2, kind: "only_straight_on" }]); expect(go(only, at(1, 0), at(4, 3)).length).toBeGreaterThan(800);
  const ex = town(grid, block(), [{ id: 1, from: 1, via: 2, to: 6, kind: "no_left_turn", t: { except: "bicycle" } }]); expect(go(ex, at(1, 0), at(4, 3), "bicycle").length).toBeLessThan(600);
});
test("a bollard stops the car, not the bicycle", () => {
  const r = town([...grid, { id: 7, x: 4, y: 2, t: { barrier: "bollard" } }], block().map(w => (w.id === 6 ? { ...w, r: [2, 7, 4] } : w)));
  expect(go(r, at(4, .5), at(4, 3.5)).length).toBeGreaterThan(900); expect(go(r, at(4, .5), at(4, 3.5), "bicycle").length).toBeLessThan(400);
});
test("stairs are for walking; a road of its own class is kept apart from cars", () => {
  const r = town(grid, block({ 6: { highway: "steps" } })); expect(go(r, at(4, .5), at(4, 3.5), "pedestrian").length).toBeLessThan(400); expect(go(r, at(1, 0), at(4, 4), "bicycle").steps.some(s => s.streets?.[0] === "Mitte")).toBe(false);
});
test("main roads and side roads meet, and a bend is no turn", () => {
  const nodes: N[] = [...grid, { id: 8, x: 12, y: 0 }, { id: 9, x: 12, y: 6 }], r = town(nodes, [...block({ 1: { highway: "primary", ref: "B 2" }, 2: { highway: "primary", ref: "B 2" } }), { id: 8, r: [6, 8, 9], t: { highway: "primary", ref: "B 2" } }]);
  const x = go(r, at(4, 3), at(12, 5)); expect(x.steps.map(s => s.type)).toEqual([1, 15, 4]); expect(x.via).toContain("B 2");
  const s = routes(r, [at(4, 3), at(10, 0), at(0, 3)], "auto")[0]; expect(s.ends!.length).toBe(2); expect(s.ends![1]).toBeCloseTo(s.len[s.len.length - 1], 1); expect(s.steps.filter(q => q.type === 4).map(q => q.text)).toEqual(["Waypoint reached", "Destination reached"]);
});
test("the exits of a roundabout are counted", () => {
  const ring: N[] = [{ id: 20, x: 0, y: -.3 }, { id: 21, x: .4, y: 0 }, { id: 22, x: 0, y: .3 }, { id: 23, x: -.4, y: 0 }, { id: 30, x: 0, y: -4 }, { id: 31, x: 4, y: 0 }, { id: 32, x: 0, y: 4 }, { id: 33, x: -4, y: 0 }];
  const r = town(ring, [{ id: 1, r: [20, 21, 22, 23, 20], t: { highway: "secondary", junction: "roundabout" } }, st(2, [30, 20], "Süd", { highway: "secondary" }), st(3, [31, 21], "Ost", { highway: "secondary" }), st(4, [32, 22], "Nord", { highway: "secondary" }), st(5, [33, 23], "West", { highway: "secondary" })]);
  const x = go(r, at(0, -3), at(0, 3)), s = x.steps.find(q => q.type === 26)!; expect(s.exit).toBe(2); expect(s.text).toBe("At the roundabout, take exit 2 onto Nord"); expect(x.steps.map(q => q.type)).toEqual([1, 26, 4]);
  expect(go(r, at(0, -3), at(3, 0)).steps.find(q => q.type === 26)!.exit).toBe(1); expect(go(r, at(0, -3), at(-3, 0)).steps.find(q => q.type === 26)!.exit).toBe(3);
});
test("a search that cannot arrive says so; a point beside the road snaps to it", () => {
  const r = town(grid, block()); expect(r.anchor(Math.round(at(2, 0)[0] * 1e6), Math.round((at(2, 0)[1] + .0002) * 1e6), "auto")!.off).toBeCloseTo(22, 0);
  const far = town([...grid, { id: 50, x: 40, y: 40 }, { id: 51, x: 44, y: 40 }], [...block(), st(50, [50, 51], "Insel")]); const a = far.anchor(Math.round(at(42, 40)[0] * 1e6), Math.round(at(42, 40)[1] * 1e6), "auto"); expect(a === null || a.off > 1000).toBe(true);
  expect(() => routes(r, [at(0, 0), [14.4, 46.7]], "auto")).toThrow(NoWay); expect(() => routes(r, [at(0, 0), at(2, -4)], "auto")).toThrow("has no road there"); // 445 m from any road: refused, not moved
});
test("both directions cost the same time on a plain street, and the heading decides where to set off", () => {
  const r = town(grid, block()), there = go(r, at(1, 0), at(7, 4)), back = go(r, at(7, 4), at(1, 0)); expect(Math.abs(there.length - back.length)).toBeLessThan(1);
  const east = routes(r, [at(2, 0), at(2, 4)], "auto", {}, 90, 0)[0], west = routes(r, [at(2, 0), at(2, 4)], "auto", {}, 270, 0)[0]; expect(east.steps.some(q => q.streets?.[0] === "Mitte")).toBe(true); expect(west.steps.some(q => q.streets?.[0] === "West")).toBe(true);
});
test("varints and cells survive the round trip", () => {
  const o = new Out(); for (const v of [0, 127, 128, 300, 2 ** 31, 2 ** 40]) o.u(v); o.z(-5); o.z(7); const i = new In(o.done()); expect([i.u(), i.u(), i.u(), i.u(), i.u(), i.u(), i.z(), i.z()]).toEqual([0, 127, 128, 300, 2 ** 31, 2 ** 40, -5, 7]);
  const src = { lon: [11500000, 11500900], lat: [48100000, 48099000], block: [0, 2], guests: [3], adj: [[{ to: 101, len: 55, attr: 0 }], [{ to: 100, len: 55, attr: 1 }], [{ to: 100, len: 9, attr: 0 }]], vBase: 100 };
  const c = decodeTopo(encodeTopo(src), { half: 3, vBase: 100, own: 2 } as any, 1, [77, 88]); expect([...c.lon]).toEqual(src.lon); expect([...c.to]).toEqual([101, 100, 100]); expect([...c.attr]).toEqual([77, 88, 77]); expect([...c.block]).toEqual([0, 2]); expect(Region.local(c, 3)).toBe(2); expect(Region.local(c, 4)).toBe(-1);
});
test("tags", () => {
  const a = attrOf({ highway: "residential", oneway: "yes" })!; expect(attrOf({ highway: "residential", oneway: "-1" })).toBe(reversed(a));
  expect(attrOf({ highway: "construction" })).toBeNull(); expect(attrOf({ highway: "service", access: "private" })).toBeNull(); expect(barrierOf({ barrier: "gate" })).toBe(0); expect(barrierOf({ barrier: "gate", access: "private" })).toBe(7); expect(barrierOf({ barrier: "bollard" })).toBe(1);
});
test("turns are worded in the language of the system", () => {
  const r = town(grid, block()); const de = (setLang("de"), go(r, at(1, 0), at(4, 3))); setLang("en");
  expect(de.steps[1].text).toBe("Links abbiegen auf Mitte"); expect(de.steps[2].text).toBe("Ziel erreicht");
});
