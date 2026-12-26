import { expect, test } from "bun:test";
import { Cog, levels, SIDE, unlzw } from "../shared/cog";
import { besideEarth, cut, dark, globeRadius, named, phase } from "../shared/moon";
import names from "../vendor/moon/names.json";

test("the phase: dark at the solar eclipse, full at the lunar ones, half and growing in between", () => {
  expect(phase(new Date("2026-08-12T17:46:00Z")).lit).toBeLessThan(.002);
  for (const d of ["2026-03-03T11:33:00Z", "2026-08-28T04:13:00Z"]) expect(phase(new Date(d)).lit, d).toBeGreaterThan(.998);
  const half = phase(new Date("2026-08-20T02:46:00Z")); expect(half.lit).toBeCloseTo(.5, 1); expect(half.waxing).toBe(true); expect(phase(new Date("2026-09-04T07:51:00Z")).waxing).toBe(false);
});
test("the night side lies on the left while the Moon grows, and is all or nothing at the ends", () => {
  expect(dark({ lit: 0, waxing: true })).toBe("M0-1A1 1 0 0 0 0 1A1.000 1 0 0 0 0-1Z"); // on round: all dark
  expect(dark({ lit: 1, waxing: true })).toBe("M0-1A1 1 0 0 0 0 1A1.000 1 0 0 1 0-1Z"); // back the same way: nothing
  expect(dark({ lit: .25, waxing: false })).toBe("M0-1A1 1 0 0 1 0 1A0.500 1 0 0 1 0-1Z");
});
test("the Moon shows only where the globe leaves it room", () => {
  expect(globeRadius(0, 0)).toBeCloseTo(81.5, 1); expect(globeRadius(0, 60)).toBeCloseTo(163, 0);
  expect(besideEarth(412, 915, 0, 0, 54)).not.toBeNull(); expect(besideEarth(412, 915, 3, 47, 54)).toBeNull(); expect(besideEarth(1400, 900, 0, 0, 54, 398)!.x).toBeGreaterThan(398);
});

/** Nine bit codes from the high bit down, enough for short data. */
const pack = (codes: number[]) => { const bits = codes.map(c => c.toString(2).padStart(9, "0")).join(""); return Uint8Array.from({ length: Math.ceil(bits.length / 8) }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).padEnd(8, "0"), 2)); };
/** Codes as an encoder writes them when it only ever clears and spells out. */
const spelled = (data: Uint8Array) => { const codes: number[] = []; data.forEach((v, i) => { if (i % 200 === 0) codes.push(256); codes.push(v); }); return pack([...codes, 257]); };
test("LZW: words, a word used while it is made, and the clear code", () => {
  expect([...unlzw(pack([256, 7, 258, 258, 8, 257]), 6)]).toEqual([7, 7, 7, 7, 7, 8]);
  expect([...unlzw(pack([256, 1, 2, 258, 260, 257]), 7)]).toEqual([1, 2, 1, 2, 1, 2, 1]);
  const d = Uint8Array.from({ length: 1000 }, (_, i) => i * 7); expect(unlzw(spelled(d), 1000)).toEqual(d);
  expect(() => unlzw(pack([256, 1, 300, 257]), 9)).toThrow();
});

/** A small mosaic in the shape of the real one: 1024 by 512, grey rising with the longitude from 0 at 0 east to 255. */
function mosaic(): ArrayBuffer {
  const tile = (c: number) => spelled(Uint8Array.from({ length: SIDE * SIDE }, (_, i) => (c * SIDE + i % SIDE) >> 2)), data = [tile(0), tile(1)], at0 = 1024, b = new Uint8Array(at0 + data[0].length + data[1].length), v = new DataView(b.buffer);
  b.set(data[0], at0); b.set(data[1], at0 + data[0].length); v.setUint32(0, 0x002b4949, true); v.setBigUint64(8, 16n, true);
  [at0, at0 + data[0].length].forEach((o, i) => { v.setBigUint64(800 + i * 8, BigInt(o), true); v.setUint32(900 + i * 4, data[i].length, true); });
  const ifd = (at: number, next: number) => { const tags = [[256, 4, 1, 1024], [257, 3, 1, 512], [258, 3, 1, 8], [259, 3, 1, 5], [322, 3, 1, SIDE], [323, 3, 1, SIDE], [324, 16, 2, 800], [325, 4, 2, 900]]; v.setBigUint64(at, BigInt(tags.length), true); tags.forEach(([t, k, n, x], i) => { const p = at + 8 + i * 20; v.setUint16(p, t, true); v.setUint16(p + 2, k, true); v.setBigUint64(p + 4, BigInt(n), true); v.setBigUint64(p + 12, BigInt(x), true); }); v.setBigUint64(at + 8 + tags.length * 20, BigInt(next), true); };
  ifd(16, 300); ifd(300, 0); return b.buffer as ArrayBuffer;
}
test("a map tile is cut from the mosaic at the right longitude, over its seam as well", async () => {
  const file = mosaic(); let asked = 0; const cog = new Cog(async (a, b) => { asked++; return file.slice(a, b + 1); }); expect(levels(file.slice(0, 1000))).toHaveLength(2);
  const t = await cut(cog, 0, 0, 0, 64), grey = (lng: number) => t[32 * 64 + Math.floor((lng / 360 + .5) * 64)];
  expect(Math.abs(grey(90) - 64)).toBeLessThan(4); expect(Math.abs(grey(-90) - 192)).toBeLessThan(4); expect(grey(3)).toBeLessThan(6); expect(grey(-3)).toBeGreaterThan(249);
  const before = asked; await cut(cog, 0, 0, 0, 64); expect(asked).toBe(before);
});
test("a piece that failed is asked for again", async () => {
  const file = mosaic(); let down = true; const cog = new Cog(async (a, b) => { if (down) throw new Error("offline"); return file.slice(a, b + 1); });
  await expect(cut(cog, 0, 0, 0, 8)).rejects.toThrow(); down = false; expect(await cut(cog, 0, 0, 0, 8)).toHaveLength(64);
});
test("names: longitudes west of the middle are negative, lettered craters are left out, the landings are where they were", () => {
  const row = { name: "Copernicus", type: "Crater, craters", code: "AA", diameter: "96.07", center_lon: "339.9214", center_lat: "9.6209" };
  expect(named(row)).toEqual(["Copernicus", -20.079, 9.621, 96.1, "crater"]); expect(named({ ...row, code: "SF" })).toBeNull();
  const at = (n: string) => (names as any[]).find(x => x[0] === n); expect(at("Tycho")[2]).toBeCloseTo(-43.3, 0); expect(at("Mare Tranquillitatis")[4]).toBe("sea");
  expect(Math.hypot(at("Apollo 11")[1] - at("Statio Tranquillitatis")[1], at("Apollo 11")[2] - at("Statio Tranquillitatis")[2])).toBeLessThan(.2);
});
