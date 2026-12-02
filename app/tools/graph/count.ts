import { readPbf } from "./pbf";
const t0 = performance.now(), by: Record<string, [number, number]> = {}; let ways = 0, refsN = 0, rel = 0; const ids: Float64Array[] = []; let cur = new Float64Array(1 << 20), n = 0;
for (const f of process.argv.slice(2)) readPbf(f, {
  way(id, refs, k, tags, has) { if (!has("highway")) return; const h = tags().highway; if (["proposed", "construction", "platform", "rest_area", "services", "razed", "abandoned", "bus_stop", "elevator"].includes(h)) return; ways++; refsN += k; (by[h] ??= [0, 0])[0]++; by[h][1] += k; for (let i = 0; i < k; i++) { if (n === cur.length) { ids.push(cur); cur = new Float64Array(1 << 20); n = 0; } cur[n++] = refs[i]; } if (k) { } },
  relation() { rel++; } });
ids.push(cur.subarray(0, n)); const all = new Float64Array(ids.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of ids) { all.set(x, o); o += x.length; } all.sort();
let uniq = 0, shared = 0; for (let i = 0; i < all.length;) { let j = i + 1; while (j < all.length && all[j] === all[i]) j++; uniq++; if (j - i > 1) shared++; i = j; }
console.log({ ways, refsN, uniq, shared, vertices_about: shared, edges_about: refsN - ways - (uniq - shared), rel, sec: (performance.now() - t0) / 1000 });
console.log(Object.entries(by).sort((a, b) => b[1][0] - a[1][0]).slice(0, 22).map(([k, v]) => `${k} ${v[0]} ${v[1]}`).join("\n"));
