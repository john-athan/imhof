// The router on the phone. The region file lies in the page's private storage (OPFS) and is read piece by piece.
import { NoWay, Region, Router, routes } from "../../shared/router";
import { t } from "../../shared/i18n";

const NAME = "region.imr"; let router: Router | null = null, handle: any = null;
const dir = () => navigator.storage.getDirectory();
const shut = () => { handle?.close(); handle = null; router = null; };
async function open(): Promise<any> {
  if (router) return info();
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
self.onmessage = async ({ data }: MessageEvent) => {
  const { id, kind } = data, back = (m: any) => (self as any).postMessage({ id, ...m });
  try {
    if (kind === "open") back({ ok: await open() });
    else if (kind === "take") { await take(data.file, n => back({ progress: n })); back({ ok: await open() }); }
    else if (kind === "drop") { shut(); await (await dir()).removeEntry(NAME).catch(() => {}); back({ ok: null }); }
    else if (kind === "route") { await open(); if (!router) throw new Error("keine Region"); const t = performance.now(), r = routes(router, data.points, data.mode, data.avoid, data.heading, data.alternatives); back({ ok: { routes: r, ms: performance.now() - t } }); }
  } catch (e: any) { back({ error: e.message, noWay: e instanceof NoWay }); }
};
