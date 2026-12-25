// Where tiles come from. c://<url> looks into the downloaded areas first and only then at the network, so a saved area
// works in flight mode; contour:// asks the contour worker, contour://<height>/ for the line at that height alone.
import { addProtocol } from "maplibre-gl";
import { SRC } from "../../shared/sources";
import { t } from "../../shared/i18n";
import { AREA_LIMIT, tileCount, areaTiles as pyramid, keyOf, type Area, type Box } from "./tiles-math";
import { copyTiles, savedBytes } from "./area-cache";

declare const __CONTOUR_WORKER__: string;
const CACHE = "imhof-areas";
let areas: Cache | null = null;
export const hasAreas = () => localStorage.getItem("imhof.areas") !== null && localStorage.getItem("imhof.areas") !== "[]";
export async function store(): Promise<Cache> { return (areas ??= await caches.open(CACHE)); }

const SEEN = "imhof-seen", FRESH = 14 * 86400000, KEEP = 5000;
let seen: Cache | null = null, puts = 0;
/** Downloaded areas first, then what was seen in the last two weeks, then the network, and without net anything old. */
export async function load(url: string, signal: AbortSignal): Promise<ArrayBuffer> {
  const k = keyOf(url), saved = hasAreas() ? await savedBytes(await (await store()).match(k)) : undefined;
  if (saved) return saved;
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

type Progress = (done: number, all: number) => void;

function localUrls(a:Area) {
  // Checking or removing an area must work without consulting the tile server.
  const template = a.template ?? localStorage.getItem("imhof.tiles") ?? `${SRC.tilejson}/-/{z}/{x}/{y}.pbf`;
  return areaTiles(a.box, template);
}

export async function checkArea(a: Area, onProgress: Progress, signal: AbortSignal) {
  const urls = localUrls(a);
  const result = await copyTiles(urls, await store(), signal, onProgress, a.blank);
  return {...result, failed: result.failed + Math.max(0, a.tiles - urls.length)};
}

export async function saveArea(name: string, box: Box, onProgress: Progress, signal: AbortSignal, retry?:Area): Promise<Area> {
  if (tileCount(box) > AREA_LIMIT) throw new Error(t("areaTooBig"));
  const template = await tileTemplate();
  const urls = areaTiles(box, template);
  await navigator.storage?.persist?.().catch(()=>false);
  const {failed, bytes, blank} = await copyTiles(urls, await store(), signal, onProgress, retry?.blank,
    url => fetch(url, { signal }));
  if (failed) throw new Error(t(failed === 1 ? "areaMissingOne" : "areaMissing",{count:failed}));
  if (!bytes) throw new Error(t("areaEmpty"));
  const a: Area = { id: retry?.id ?? crypto.randomUUID(), name, box, tiles: urls.length, bytes, blank,
    template: keyOf(template), at: Date.now() };
  const all = areaList();
  save(retry ? all.map(row=>row.id === retry.id ? a : row) : [...all, a]);
  return a;
}
export async function dropArea(id: string) {
  const all = areaList(), rest = all.filter(a => a.id !== id), gone = all.find(a => a.id === id); if (!gone) return;
  const keep = new Set(rest.flatMap(a => localUrls(a).map(keyOf))), c = await store();
  for (const u of localUrls(gone)) if (!keep.has(keyOf(u))) await c.delete(keyOf(u));
  save(rest);
}
