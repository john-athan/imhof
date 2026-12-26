// What the app carries of the Moon, into vendor/moon: the tiles down to zoom 3, the disc that hangs beside the Earth, the
// Earth as it hangs beside the Moon, and the names. Needs ImageMagick (convert) and unzip: bun tools/moon.ts <work folder>
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Cog, SIDE } from "../shared/cog";
import { APOLLO, CARRIED, cut, named, type Name } from "../shared/moon";
import { MOON_TONE } from "../shared/light";
import { SRC } from "../shared/sources";

const work = process.argv[2]; if (!work) { console.error("usage: bun tools/moon.ts <work folder>"); process.exit(1); }
mkdirSync(work, { recursive: true }); const out = join(import.meta.dir, "../vendor/moon"), R = Math.PI / 180;
const fetched = async (url: string, name: string) => { const f = join(work, name); if (!existsSync(f)) { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); writeFileSync(f, new Uint8Array(await r.arrayBuffer())); } return f; };
const run = (cmd: string[], stdin?: Uint8Array) => { const p = Bun.spawnSync(cmd, { stdin, maxBuffer: 1 << 28 }); if (p.exitCode) throw new Error(`${cmd[0]}: ${p.stderr}`); return p.stdout; };
const webp = (rgb: Uint8Array, w: number, h: number, file: string, quality: number, kind = "PPM") => run(["convert", ...(kind === "RGBA" ? ["-size", `${w}x${h}`, "-depth", "8", "rgba:-"] : ["ppm:-"]), "-quality", String(quality), "-define", "webp:method=6", file], kind === "RGBA" ? rgb : Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), rgb]));

const names: Name[] = [];
{ // the names, from the table of the gazetteer (dBase)
  const zip = await fetched("https://asc-planetarynames-data.s3.us-west-2.amazonaws.com/MOON_nomenclature_center_pts.zip", "names.zip"), b = Buffer.from(run(["unzip", "-p", zip, "MOON_nomenclature_center_pts.dbf"]));
  const many = b.readUInt32LE(4), head = b.readUInt16LE(8), row = b.readUInt16LE(10), fields: [string, number, number][] = [];
  for (let o = 32, at = 1; b[o] !== 13; o += 32) { fields.push([b.toString("latin1", o, o + 11).split("\0")[0], at, b[o + 16]]); at += b[o + 16]; }
  for (let i = 0; i < many; i++) { const p = head + i * row, n = named(Object.fromEntries(fields.map(([k, at, l]) => [k, b.toString("utf8", p + at, p + at + l).trim()])) as any); if (n) names.push(n); }
}
if (names.length < 1500) throw new Error(`only ${names.length} names, the old files stay`);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
names.sort((a, b) => b[3] - a[3]); writeFileSync(join(out, "names.json"), "[\n" + [...APOLLO, ...names].map(n => JSON.stringify(n)).join(",\n") + "\n]\n");

// one zoom finer than what is carried, then halved again and again
const cog = new Cog(async (a, b) => { const r = await fetch(SRC.moon, { headers: { range: `bytes=${a}-${b}` } }); if (r.status !== 206) throw new Error(`${r.status} for the mosaic`); return r.arrayBuffer(); }, 400);
let side = SIDE * 2 ** (CARRIED + 1), world = new Uint8Array(side * side); const n = side / SIDE;
await Promise.all(Array.from({ length: 8 }, async (_, k) => { for (let i = k; i < n * n; i += 8) { const x = i % n, y = Math.floor(i / n), t = await cut(cog, CARRIED + 1, x, y); for (let j = 0; j < SIDE; j++) world.set(t.subarray(j * SIDE, (j + 1) * SIDE), (y * SIDE + j) * side + x * SIDE); } }));
for (let z = CARRIED; z >= 0; z--) {
  const s = side / 2, half = new Uint8Array(s * s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const i = 2 * y * side + 2 * x; half[y * s + x] = (world[i] + world[i + 1] + world[i + side] + world[i + side + 1] + 2) >> 2; }
  world = half; side = s;
  for (let ty = 0; ty < 2 ** z; ty++) for (let tx = 0; tx < 2 ** z; tx++) {
    const rgb = new Uint8Array(SIDE * SIDE * 3); for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) rgb.set(MOON_TONE[world[(ty * SIDE + y) * side + tx * SIDE + x]], (y * SIDE + x) * 3);
    mkdirSync(join(out, String(z), String(tx)), { recursive: true }); webp(rgb, SIDE, SIDE, join(out, String(z), String(tx), `${ty}.webp`), 68);
  }
  if (z === 2) globe("moon.webp", 0, 0, (lng, lat) => { const x = Math.floor((lng / 360 + .5) * side) % side, y = Math.floor((1 - Math.asinh(Math.tan(lat * R)) / Math.PI) / 2 * side); return MOON_TONE[world[Math.max(0, Math.min(side - 1, y)) * side + x]]; });
}

/** A globe as seen from far away, north up, 192 pixels wide, drawn at three times the size. */
function globe(file: string, lng0: number, lat0: number, colour: (lng: number, lat: number) => number[]) {
  const w = 192, k = 3, px = new Uint8Array(w * w * 4), s0 = Math.sin(lat0 * R), c0 = Math.cos(lat0 * R);
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const sum = [0, 0, 0]; let hit = 0;
    for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) {
      const x = ((i + (a + .5) / k) / w) * 2 - 1, y = 1 - ((j + (b + .5) / k) / w) * 2, q = x * x + y * y; if (q > 1) continue;
      const z = Math.sqrt(1 - q), lat = Math.asin(y * c0 + z * s0) / R, lng = lng0 + Math.atan2(x, z * c0 - y * s0) / R, c = colour(((lng + 540) % 360) - 180, lat); hit++; for (let m = 0; m < 3; m++) sum[m] += c[m] * (.72 + .28 * z);
    }
    if (hit) px.set([sum[0] / hit, sum[1] / hit, sum[2] / hit, hit / (k * k) * 255], (j * w + i) * 4);
  }
  webp(px, w, w, join(out, file), 86, "RGBA");
}
{ // the Earth, from the coastlines of Natural Earth (public domain)
  const file = await fetched("https://registry.npmjs.org/world-atlas/-/world-atlas-2.0.2.tgz", "atlas.tgz"), topo = JSON.parse(Buffer.from(run(["tar", "-xzOf", file, "package/land-110m.json"])).toString()), [kx, ky] = topo.transform.scale, [dx, dy] = topo.transform.translate;
  const arcs: number[][][] = topo.arcs.map((a: number[][]) => { let x = 0, y = 0; return a.map(p => [(x += p[0]) * kx + dx, (y += p[1]) * ky + dy]); });
  const rings: number[][][] = topo.objects.land.geometries.flatMap((g: any) => (g.type === "Polygon" ? [g.arcs] : g.arcs)).flat().map((r: number[]) => r.flatMap(i => (i < 0 ? [...arcs[~i]].reverse() : arcs[i]))).filter((r: number[][]) => { const x = r.map(p => p[0]), y = r.map(p => p[1]); return Math.max(...x) - Math.min(...x) < 350 || Math.max(...y) - Math.min(...y) > 10; }); // Fiji lies on both sides of the date line
  const land = (x: number, y: number) => { let odd = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) odd = !odd; return odd; };
  globe("earth.webp", 10, 28, (lng, lat) => !land(lng, lat) ? [74, 146, 204] : lat > 68 || lat < -62 ? [238, 245, 250] : lat > 14 && lat < 33 && lng < 60 ? [226, 208, 160] : [138, 184, 118]);
}
console.log(names.length, "names,", String(run(["du", "-sh", out])).split("\t")[0]);
