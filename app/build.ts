// Builds the web app into dist/. The Android app packs that folder; a browser can be served it by tools/serve.ts.
import { compile, compileModule } from "svelte/compiler";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const root = import.meta.dir, out = join(root, "dist"), dev = process.argv.includes("--dev");
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, "assets"), { recursive: true });
const svelte: import("bun").BunPlugin = { name: "svelte", setup(b) {
  b.onLoad({ filter: /\.svelte$/ }, async ({ path }) => ({ contents: compile(await Bun.file(path).text(), { filename: basename(path), generate: "client", css: "injected", dev }).js.code, loader: "js" }));
  b.onLoad({ filter: /\.svelte\.ts$/ }, async ({ path }) => ({ contents: compileModule(new Bun.Transpiler({ loader: "ts" }).transformSync(await Bun.file(path).text()), { filename: basename(path), generate: "client", dev }).js.code, loader: "js" }));
} };
const bundle = async (entry: string, name: string, define: Record<string, string> = {}) => {
  const r = await Bun.build({ entrypoints: [join(root, entry)], outdir: join(out, "assets"), naming: `${name}-[hash].[ext]`, minify: !dev, sourcemap: dev ? "inline" : "none", target: "browser", format: "esm", plugins: [svelte], conditions: ["browser"], define });
  if (!r.success) { console.error(r.logs); process.exit(1); }
  return "/assets/" + readdirSync(join(out, "assets")).find(f => f.startsWith(name + "-") && f.endsWith(".js"))!;
};
const contour = await bundle("client/map/contour-worker.ts", "contour");
const worker = await bundle("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "mapworker");
const router = await bundle("client/lib/router-worker.ts", "router");
const js = await bundle("client/main.ts", "main", { __CONTOUR_WORKER__: JSON.stringify(contour), __MAP_WORKER__: JSON.stringify(worker), __ROUTER_WORKER__: JSON.stringify(router) });
const css = readFileSync(join(root, "client/app.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), cssName = `/assets/app-${Bun.hash(css).toString(36)}.css`;
writeFileSync(join(out, cssName), css);
writeFileSync(join(out, "index.html"), readFileSync(join(root, "client/index.html"), "utf8").replaceAll("__CSS__", cssName).replaceAll("__JS__", js));
cpSync(join(root, "vendor/fonts"), join(out, "fonts"), { recursive: true });
cpSync(join(root, "vendor/voice"), join(out, "voice"), { recursive: true });
cpSync(join(root, "vendor/moon"), join(out, "moon"), { recursive: true });
cpSync(join(root, "vendor/webcams.json"), join(out, "webcams.json"));
cpSync(join(root, "client/icons"), out, { recursive: true });
const size = (p: string) => (Bun.gzipSync(readFileSync(join(out, p))).length / 1024).toFixed(0) + " KB gz";
console.log(`main ${size(js)}, map worker ${size(worker)}, contour ${size(contour)}, router ${size(router)}`);
