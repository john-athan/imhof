// The router on the phone. The region file lies in the page's private storage (OPFS) and is read piece by piece.
import { NoWay, Region, Router, routes } from "../../shared/router";
import { allowed } from "../../shared/router/cost";
import { classOf, hardOf, surfaceOf } from "../../shared/router/format";
import { metres } from "../../shared/router/search";
import { weave } from "../../shared/router/weave";
import { addressAt, lookUp, ofKind, sheet, type Sheet } from "../../shared/atlas";
import type { Pt } from "../../shared/geo";
import { setLang, t } from "../../shared/i18n";

const NAME = "region.imr"; let router: Router | null = null, handle: any = null;
const dir = () => navigator.storage.getDirectory();
const shut = () => { handle?.close(); handle = null; router = null; };
/** One opening at a time: the file lets itself be held once, and a second try beside the first would answer "no region". */
let opening: Promise<any> | null = null;
const open = (): Promise<any> => router ? Promise.resolve(info()) : (opening ??= load().finally(() => { opening = null; }));
async function load(): Promise<any> {
  let f: any; try { f = await (await dir()).getFileHandle(NAME); } catch { return null; }
  handle = await f.createSyncAccessHandle();
  try { const size = handle.getSize(); router = new Router(new Region({ size, read(at, len) { const b = new Uint8Array(len); handle.read(b, { at }); return b; } })); return info(); } catch { shut(); await (await dir()).removeEntry(NAME).catch(() => {}); return null; }
}
const info = () => { const h = router!.region.head; return { name: h.name, built: h.built, box: h.box, bytes: handle.getSize() }; };
async function take(file: Blob, progress: (n: number) => void) {
  // into a second file first: a broken one must not replace a good one
  const tmp = await (await dir()).getFileHandle(NAME + ".new", { create: true }), h = await (tmp as any).createSyncAccessHandle(); let at = 0;
  try {
    h.truncate(0); const r = file.stream().getReader(); for (;;) { const { done, value } = await r.read(); if (done) break; h.write(value, { at }); at += value.length; progress(at); } h.flush();
    new Region({ size: h.getSize(), read(p, len) { const b = new Uint8Array(len); h.read(b, { at: p }); return b; } });
  } catch (e) { h.close(); await (await dir()).removeEntry(NAME + ".new").catch(() => {}); throw e instanceof Error && /route file|Routendatei|Quota/i.test(e.message + e.name) ? new Error(/quota/i.test(e.name) ? t("storageFull") : e.message) : new Error(t("notRouteFile")); }
  h.close(); shut(); await (tmp as any).move(NAME);
}
/* ---- out of the map: a register of places and road networks, for when nobody else answers ---- */
const sheets = new Map<string, Sheet>(), nets = new Map<number, Router>(), M = 1e6;
const pages = (keys: string[]) => keys.flatMap(k => sheets.get(k) ?? []);
/** A network that was asked for goes to the back of the line, the one unused longest is dropped first. */
function held(net: number): Router | undefined { const r = nets.get(net); if (r) { nets.delete(net); nets.set(net, r); } return r; }
async function network(net?: number): Promise<Router> { if (net !== undefined) { const r = held(net); if (!r) throw new Error("no such network"); return r; } await open(); if (!router) throw new Error(t("noNetNoRegion")); return router; }
/** Metres from each place to the nearest way one may walk, Infinity where it is too hard. */
function near(r: Router, at: Pt[], hard: number): number[] { return at.map(p => { const a = r.anchor(Math.round(p[0] * M), Math.round(p[1] * M), "pedestrian"); return !a || !allowed(a.cell.attr[a.h], "pedestrian") || hardOf(a.cell.attr[a.h]) >= Math.min(hard, 3) ? Infinity : a.off; }); }
/** What a walk goes over: the share of paths and of tarmac, and the hardest stretch. */
function ground(r: Router, line: Pt[], hard?: number) {
  let all = 0, path = 0, paved = 0, sac = 0; for (let i = 1; i < line.length; i++) { const a = r.anchor(Math.round(line[i - 1][0] * M), Math.round(line[i - 1][1] * M), "pedestrian"), b = r.anchor(Math.round(line[i][0] * M), Math.round(line[i][1] * M), "pedestrian"), f = a && b && r.find(a, b, "pedestrian", { hard }); if (!f) continue; f.halves.forEach((g, k) => { const c = f.cells[k], h = g - c.e.hBase, x = c.attr[h], l = c.len[h], w = classOf(x); all += l; if (w === 11 || w === 12 || w === 9 || w === 17 || w === 14) path += l; if (surfaceOf(x) === 0) paved += l; sac = Math.max(sac, hardOf(x)); }); }
  return all ? { path: path / all, paved: paved / all, sac: sac + 1 } : null;
}
function table(r: Router, from: Pt[], to: Pt[], mode: any, avoid: any, far?: number) { return from.map(a => to.map(b => { if (metres(a[0] * M, a[1] * M, b[0] * M, b[1] * M) < 1) return { time: 0, length: 0 }; try { const x = routes(r, [a, b], mode, avoid, undefined, 0, far)[0]; return { time: x.time, length: x.length }; } catch { return null; } })); }
self.onmessage = async ({ data }: MessageEvent) => {
  if (data.lang) setLang(data.lang); const { id, kind } = data, back = (m: any) => (self as any).postMessage({ id, ...m });
  try {
    if (kind === "open") back({ ok: await open() });
    else if (kind === "take") { await take(data.file, n => back({ progress: n })); back({ ok: await open() }); }
    else if (kind === "drop") { shut(); await (await dir()).removeEntry(NAME).catch(() => {}); back({ ok: null }); }
    else if (kind === "route") { const r = await network(data.net), t = performance.now(), x = routes(r, data.points, data.mode, data.avoid, data.heading, data.alternatives, data.far); back({ ok: { routes: x, ms: performance.now() - t } }); }
    else if (kind === "table") back({ ok: table(await network(data.net), data.from, data.to, data.mode, data.avoid, data.far) });
    else if (kind === "near") back({ ok: near(await network(data.net), data.at, data.hard) });
    else if (kind === "ground") back({ ok: ground(await network(data.net), data.line, data.hard) });
    else if (kind === "weave") { const r = weave(data.tiles); if (r) { nets.set(data.net, new Router(r)); if (nets.size > 6) nets.delete(nets.keys().next().value!); } back({ ok: !!r }); }
    else if (kind === "has") back({ ok: !!held(data.net) });
    else if (kind === "forget") { sheets.clear(); back({ ok: true }); }
    else if (kind === "sheets") { for (const x of data.tiles) try { sheets.set(x.key, sheet(x.b, x.z, x.x, x.y)); } catch { /* a broken tile holds nothing */ } back({ ok: true }); }
    else if (kind === "find") back({ ok: lookUp(data.q, data.near, pages(data.keys)) });
    else if (kind === "kind") back({ ok: ofKind(data.tags, data.at, data.km, pages(data.keys)) });
    else if (kind === "address") back({ ok: addressAt(data.at, pages(data.keys)) });
  } catch (e: any) { back({ error: e.message, noWay: e instanceof NoWay }); }
};
