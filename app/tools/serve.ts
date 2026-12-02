// Serves dist/ for a browser on this machine: bun tools/serve.ts [port]
import { join, normalize } from "node:path";
const dist = join(import.meta.dir, "../dist"), port = Number(process.argv[2] ?? 4330);
Bun.serve({ port, hostname: "127.0.0.1", async fetch(r) { const p = normalize(new URL(r.url).pathname), f = Bun.file(join(dist, p === "/" ? "index.html" : p)); return (await f.exists()) ? new Response(f, { headers: { "cache-control": "no-store" } }) : new Response(Bun.file(join(dist, "index.html"))); } });
console.log(`http://127.0.0.1:${port}`);
