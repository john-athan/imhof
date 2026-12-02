// bun tools/graph/try.ts <region> <lat,lon> <lat,lon> [mode]
import { closeSync, openSync, readSync, fstatSync } from "node:fs";
import { Region, Router, routes, type Source, type Travel } from "../../shared/router";
import type { Pt } from "../../shared/geo";
export function fileSource(f: string): Source { const fd = openSync(f, "r"); return { size: fstatSync(fd).size, read(at, len) { const b = new Uint8Array(len); readSync(fd, b, 0, len, at); return b; } }; }
if (import.meta.main) {
  const [f, a, b, m = "auto"] = process.argv.slice(2), p = (s: string): Pt => s.split(",").map(Number).reverse() as Pt;
  const t0 = performance.now(), r = new Router(new Region(fileSource(f))), t1 = performance.now();
  for (const k of [1, 2]) { const t2 = performance.now(), x = routes(r, [p(a), p(b)], m as Travel, {}, undefined, k === 1 ? 0 : 2); console.log(`${k === 1 ? "first" : "again, with alternatives"}: ${(performance.now() - t2).toFixed(0)} ms, settled ${r.lastSettled}`, x.map(q => `${(q.time / 60).toFixed(1)} min ${(q.length / 1000).toFixed(1)} km ${q.via}`)); if (k === 1) console.log(x[0].steps.map(s => `${String(Math.round(s.length)).padStart(6)} m ${String(s.type).padStart(3)} ${s.text}`).join("\n")); }
  console.log(`open ${(t1 - t0).toFixed(0)} ms`);
}
