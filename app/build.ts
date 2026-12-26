// Builds the web app into dist/. The Android app packs that folder; a browser can be served it by tools/serve.ts.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join } from "node:path";

const root = import.meta.dir, out = join(root, "dist"), dev = process.argv.includes("--dev");
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, "assets"), { recursive: true });
// Only svelte and maplibre-gl are installed: tools/prune-lock.ts keeps their own dependencies out of bun.lock.
// Both ship self-contained builds. The compiler is loaded by its path ("svelte/compiler" would resolve to the
// unbundled sources, which want those packages), and esm-env, the one helper the Svelte runtime imports, is
// these modules, loaded under the paths the package's files would have so chunk names come out the same.
const { compile, compileModule } = createRequire(import.meta.url)(join(root, "node_modules/svelte/compiler/index.js")) as typeof import("svelte/compiler");
// the modules of esm-env 1.2.2 (MIT, Copyright (c) Benjamin McCann) that a browser build reaches
const esmEnv: Record<string, [file: string, code: string]> = {
  "esm-env": ["index.js", `export { default as BROWSER } from 'esm-env/browser';
export { default as DEV } from 'esm-env/development';
export { default as NODE } from 'esm-env/node';`],
  "esm-env/browser": ["true.js", `export default true;`],
  "esm-env/development": ["dev-fallback.js", `const node_env = globalThis.process?.env?.NODE_ENV;
export default node_env && !node_env.toLowerCase().startsWith('prod');`],
  "esm-env/node": ["false.js", `export default false;`],
};
const at = (file: string) => join(root, "node_modules/esm-env", file);
const svelte: import("bun").BunPlugin = { name: "svelte", setup(b) {
  b.onResolve({ filter: /^esm-env(\/.*)?$/ }, ({ path }) => ({ path: at(esmEnv[path]![0]) }));
  b.onLoad({ filter: /node_modules\/esm-env\// }, ({ path }) => ({ contents: Object.values(esmEnv).find(([f]) => at(f) === path)![1], loader: "js" }));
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
