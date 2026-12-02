// Turns the Maki icons (vendor/maki, CC0) into one JSON of path strings for client/map/images.ts. Run when they change.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const dir = new URL("../vendor/maki/", import.meta.url).pathname, out: Record<string, string> = {};
for (const f of readdirSync(dir)) if (f.endsWith(".svg") && !/-JP|stroked/.test(f)) {
  const d = [...readFileSync(dir + f, "utf8").matchAll(/\sd="([^"]+)"/g)].map(m => m[1].replace(/&#x[0-9A-F]+;|\s+/gi, " ")).join(" ");
  if (d) out[f.slice(0, -4)] = d.trim();
}
writeFileSync(new URL("../client/map/maki.json", import.meta.url).pathname, JSON.stringify(out));
console.log(Object.keys(out).length, "icons");
