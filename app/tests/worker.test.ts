// The real router worker behind a stand-in for the browser: networks out of one real map tile, and a region file that,
// like the real one, can be held open only once.
import { afterAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { pack } from "../shared/router/pack";
import type { Pt } from "../shared/geo";

const tile = new Uint8Array(readFileSync(`${import.meta.dir}/tiles/14-8709-5718.pbf`)), region: number[] = [];
pack({ name: "Kochel", box: [11, 47, 12, 48], names: [""], lat: Int32Array.from([47600000, 47601000]), lon: Int32Array.from([11300000, 11300000]), uses: new Uint8Array(2), flag: new Uint8Array(2), at: Int32Array.from([0, 1]), wayAt: [0, 2], wayAttr: [1], wayName: [0], bans: [] }, (p, o) => { p.forEach((v, i) => (region[o + i] = v)); });
let held = false, online = true, net = true;
const handle = { getSize: () => region.length, read: (b: Uint8Array, { at }: { at: number }) => b.set(region.slice(at, at + b.length)), close: () => { held = false; } };
const file = { createSyncAccessHandle: async () => { if (held) throw new Error("NoModificationAllowedError"); held = true; return handle; } };
let page: { onmessage?: (m: any) => void } = {};
const stand: Record<string, unknown> = {
  __ROUTER_WORKER__: "router-worker.js",
  navigator: { get onLine() { return online; }, storage: { getDirectory: async () => ({ getFileHandle: async () => file, removeEntry: async () => {} }) } },
  localStorage: { getItem: (k: string) => (k === "imhof.tiles" ? "https://t/{z}/{x}/{y}" : k === "imhof.tilesAt" ? String(Date.now()) : null), setItem() {} },
  caches: { open: async () => ({ match: async () => undefined, put: async () => {}, keys: async () => [] }) },
  fetch: async () => { if (!net) throw new TypeError("Failed to fetch"); return new Response(tile.slice()); },
  postMessage: (data: any) => page.onmessage!({ data }),
  Worker: class { constructor() { page = this as any; } postMessage(data: any) { queueMicrotask(() => (self as any).onmessage({ data })); } },
};
const before = Object.keys(stand).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)] as const), message = (globalThis as any).onmessage;
for (const [k, v] of Object.entries(stand)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
afterAll(() => { for (const [k, d] of before) d ? Object.defineProperty(globalThis, k, d) : delete (globalThis as any)[k]; (globalThis as any).onmessage = message; });
await import("../client/lib/router-worker");
const { ask, getRegion } = await import("../client/lib/routing"), { mapNet } = await import("../client/lib/fallback"), { heights } = await import("../client/map/heights");

test("asked twice at once, the region file is there both times", async () => {
  const [a, b] = await Promise.all([getRegion(), ask({ kind: "open" })]); expect(a?.name).toBe("Kochel"); expect(b?.name).toBe("Kochel");
});
test("a network of the map that is used again is still there after many others", async () => {
  const here: Pt[] = [[11.361, 47.659]], first = (await mapNet(here, "pedestrian"))!;
  for (let i = 1; i <= 6; i++) { await mapNet([[11.361 + i * .2, 47.659]], "pedestrian"); if (i === 3) await mapNet(here, "pedestrian"); }
  const again = (await mapNet(here, "pedestrian"))!; expect(first.whole).toBe(true);
  expect(await ask({ kind: "near", net: again.net, at: here, hard: 2 })).toHaveLength(1);
});
test("heights that cannot be had are said in words", async () => {
  net = false; const way: Pt[] = [[14.09, 46.36], [14.1, 46.37]];
  await expect(heights(way)).rejects.toThrow("terrain heights"); online = false; await expect(heights(way)).rejects.toThrow("There is no connection"); online = true; net = true;
});
