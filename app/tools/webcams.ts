// The webcams of the world out of OpenStreetMap into vendor/webcams.json, one per line. Run it before a release: bun tools/webcams.ts [answer.json]
import { readFileSync, writeFileSync } from "node:fs";
import { rows } from "../shared/webcams";
const q = `[out:json][timeout:90];(nwr["contact:webcam"];nwr["webcam"~"^http"];nwr["surveillance:type"="webcam"]["website"];nwr["surveillance"="webcam"]["website"];);out tags center;`;
const file = process.argv[2], answer = file ? JSON.parse(readFileSync(file, "utf8")) : await (await fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: { "User-Agent": "imhof-build/1" }, body: new URLSearchParams({ data: q }) })).json() as any;
const all = rows(answer.elements); if (all.length < 5000) throw new Error(`only ${all.length} webcams, the old list stays`);
writeFileSync(new URL("../vendor/webcams.json", import.meta.url).pathname, "[\n" + all.map(r => JSON.stringify(r)).join(",\n") + "\n]\n");
console.log(all.length, "webcams of", answer.elements.length, "from", answer.osm3s?.timestamp_osm_base);
