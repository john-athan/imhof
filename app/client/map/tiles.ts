// Where tiles come from. c://<url> looks into the downloaded areas first and only then at the network, so a saved area
// works in flight mode; contour:// asks the contour worker, contour://<height>/ for the line at that height alone.
import { addProtocol } from "maplibre-gl";
import { SRC } from "../../shared/sources";
import { t } from "../../shared/i18n";
import { areaTiles as pyramid, keyOf, type Area, type Box } from "./tiles-math";

declare const __CONTOUR_WORKER__: string;
const CACHE = "imhof-areas";
let areas: Cache | null = null;
export const hasAreas = () => localStorage.getItem("imhof.areas") !== null && localStorage.getItem("imhof.areas") !== "[]";
export async function store(): Promise<Cache> { return (areas ??= await caches.open(CACHE)); }

const SEEN = "imhof-seen", FRESH = 14 * 86400000, KEEP = 5000;
let seen: Cache | null = null, puts = 0;
/** Downloaded areas first, then what was seen in the last two weeks, then the network, and without net anything old. */
export async function load(url: string, signal: AbortSignal): Promise<ArrayBuffer> {
  const k = keyOf(url), saved = hasAreas() ? await (await store()).match(k) : undefined;
  if (saved) return saved.arrayBuffer();
  seen ??= await caches.open(SEEN).catch(() => null);
  const old = await seen?.match(k);
  if (old && Date.now() - Number(old.headers.get("x-at")) < FRESH) return old.arrayBuffer();
  try {
    const r = await fetch(url, { signal });
    if (r.status === 404 || r.status === 204) return new ArrayBuffer(0);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    const b = await r.arrayBuffer();
    seen?.put(k, new Response(b.slice(0), { headers: { "x-at": String(Date.now()) } })).then(() => { if (++puts % 400 === 0) prune(); }).catch(() => {});
    return b;
  } catch (e) { if (old && !signal.aborted) return old.arrayBuffer(); throw e; }
}
async function prune() { const k = (await seen?.keys()) ?? []; for (const x of k.slice(0, Math.max(0, k.length - KEEP))) await seen!.delete(x); }

export function installProtocols() {
  addProtocol("c", async (req, abort) => ({ data: await load(req.url.slice(4), abort.signal) }));
  let worker: Worker | null = null, n = 0; const waiting = new Map<number, [(v: any) => void, (e: any) => void]>();
  addProtocol("contour", (req, abort) => new Promise((ok, no) => {
    if (!worker) { worker = new Worker(__CONTOUR_WORKER__, { type: "module" }); worker.onmessage = e => { const w = waiting.get(e.data.id); waiting.delete(e.data.id); if (w) e.data.error ? w[1](new Error(e.data.error)) : w[0]({ data: e.data.buf.buffer }); }; }
    const path = req.url.slice(10).split("/").map(Number), [z, x, y] = path.slice(-3), only = path.length > 3 ? path[0] : undefined, id = ++n;
    waiting.set(id, [ok, no]); abort.signal.addEventListener("abort", () => { if (waiting.delete(id)) no(new DOMException("aborted", "AbortError")); });
    worker.postMessage({ id, z, x, y, only });
  }));
}

/** The vector tile address. The last known one is used at once, the current one is fetched for next time. */
export async function tileTemplate(): Promise<string> {
  const fetchIt = fetch(SRC.tilejson).then(r => r.json()).then(j => { localStorage.setItem("imhof.tiles", j.tiles[0]); return j.tiles[0] as string; });
  const known = localStorage.getItem("imhof.tiles"), at = Number(localStorage.getItem("imhof.tilesAt") ?? 0);
  fetchIt.then(() => localStorage.setItem("imhof.tilesAt", String(Date.now()))).catch(() => {});
  // an old tile set is deleted upstream after some weeks
  if (known && Date.now() - at < 6 * 86400000) return "c://" + known;
  return "c://" + await fetchIt.catch(() => known ?? `${SRC.tilejson}/-/{z}/{x}/{y}.pbf`);
}

/* ---- saved areas ---- */
export const areaList = (): Area[] => JSON.parse(localStorage.getItem("imhof.areas") ?? "[]");
const save = (a: Area[]) => localStorage.setItem("imhof.areas", JSON.stringify(a));
export const areaTiles = (box: Box, template: string) => pyramid(box, template.replace(/^c:\/\//, ""), SRC.dem);
export const AREA_LIMIT = 9000;

export async function saveArea(name: string, box: Box, onProgress: (done: number, all: number) => void, signal: AbortSignal): Promise<Area> {
  const urls = areaTiles(box, await tileTemplate()), c = await store(); let done = 0, bytes = 0, at = 0, failed = 0;
  if (urls.length > AREA_LIMIT) throw new Error(t("areaTooBig"));
  await navigator.storage?.persist?.();
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (at < urls.length && !signal.aborted) {
      const u = urls[at++], k = keyOf(u);
      try { const r = (await c.match(k)) ?? await fetch(u, { signal }); if (r.ok) { const b = await r.arrayBuffer(); bytes += b.byteLength; await c.put(k, new Response(b)); } else if (r.status !== 404) failed++; } catch { if (signal.aborted) return; failed++; }
      onProgress(++done, urls.length);
    }
  }));
  if (signal.aborted) throw new DOMException("aborted", "AbortError");
  if (failed > urls.length * .02) throw new Error(`${failed} von ${urls.length} Kacheln kamen nicht an. Versuch es noch einmal.`);
  const a: Area = { id: crypto.randomUUID(), name, box, tiles: urls.length, bytes, at: Date.now() };
  save([...areaList(), a]); return a;
}
export async function dropArea(id: string) {
  const rest = areaList().filter(a => a.id !== id), gone = areaList().find(a => a.id === id); if (!gone) return;
  const t = await tileTemplate(), keep = new Set(rest.flatMap(a => areaTiles(a.box, t).map(keyOf))), c = await store();
  for (const u of areaTiles(gone.box, t)) if (!keep.has(keyOf(u))) await c.delete(keyOf(u));
  save(rest);
}
