// Routes for car, bicycle and foot: by the open server, else here from the saved region, else here from the roads the map draws.
import { drive, type Avoid, type Mode, type Route } from "../../shared/routes";
import type { Pt } from "../../shared/geo";
import { lang, t } from "../../shared/i18n";
import { mapNet, resting, rest, rested, slack, REGION } from "./fallback";
declare const __ROUTER_WORKER__: string;
export type RegionInfo = { name: string; built: string; box: [number, number, number, number]; bytes: number };
let worker: Worker | null = null, n = 0; const open = new Map<number, { ok: (v: any) => void; no: (e: any) => void; step?: (n: number) => void }>();
export function ask(m: any, step?: (n: number) => void, give: Transferable[] = []): Promise<any> {
  if (!worker) { worker = new Worker(__ROUTER_WORKER__, { type: "module" }); worker.onmessage = ({ data }) => { const w = open.get(data.id); if (!w) return; if (data.progress !== undefined) return w.step?.(data.progress); open.delete(data.id); data.error ? w.no(Object.assign(new Error(data.error), { noWay: data.noWay })) : w.ok(data.ok); }; worker.onerror = () => { open.forEach(w => w.no(new Error(t("routerCrashed")))); open.clear(); worker?.terminate(); worker = null; }; }
  return new Promise((ok, no) => { const id = ++n; open.set(id, { ok, no, step }); worker!.postMessage({ id, lang: lang(), ...m }, give); });
}
let region: RegionInfo | null | undefined;
export async function getRegion(): Promise<RegionInfo | null> { return region !== undefined ? region : (region = await ask({ kind: "open" }).catch(() => null)); }
export async function takeRegion(file: Blob, step: (n: number) => void): Promise<RegionInfo> { await navigator.storage?.persist?.(); return (region = await ask({ kind: "take", file }, step)); }
export async function dropRegion() { await ask({ kind: "drop" }); region = null; }

const inside = (g: RegionInfo, p: Pt) => p[0] > g.box[0] && p[0] < g.box[2] && p[1] > g.box[1] && p[1] < g.box[3];
export const covers = async (points: Pt[]) => { const g = await getRegion(); return !!g && points.every(p => inside(g, p)); };
/** The server first. Without net, when it fails or takes too long, or when it is switched off, the saved region steps in,
 *  and where there is none the map's own roads. If nothing can, the server's reason is the one that is told. */
export async function roads(points: Pt[], mode: Exclude<Mode, "transit">, avoid: Avoid, heading: number | undefined, signal: AbortSignal | undefined, server: boolean, alternatives = 2): Promise<{ routes: Route[]; own: boolean; map: boolean }> {
  const plain = points.map(p => [p[0], p[1]] as Pt), mine = await covers(plain); signal?.throwIfAborted(); let why: any = null;
  if (server && navigator.onLine && !resting("routes")) {
    const slow = AbortSignal.timeout(mine ? 7000 : 12000);
    try { const routes = await drive(points, mode, avoid, heading, signal ? AbortSignal.any([signal, slow]) : slow); rested("routes"); return { routes, own: false, map: false }; }
    catch (e: any) { signal?.throwIfAborted(); why = e.name === "TimeoutError" || e.name === "AbortError" || e.name === "TypeError" ? new Error(t("routeServerDown")) : e; if (why.message === t("routeServerDown")) rest("routes"); }
  }
  const job = { kind: "route", points: plain, mode, avoid: { ...avoid }, heading, alternatives };
  if (mine) try { const r = await ask({ ...job, far: REGION }); signal?.throwIfAborted(); return { routes: r.routes, own: true, map: false }; } catch (e: any) { signal?.throwIfAborted(); why ??= e; }
  if (why && why.message !== t("routeServerDown") && !mine) throw why; // the server knows better: there is no way, or it is too far
  let last: any = null;
  for (let z = 14; z > 8;) {
    const n = await mapNet(plain, mode, z, signal); if (!n) break;
    try { const r = await ask({ ...job, net: n.net, far: slack(n.z) }); signal?.throwIfAborted(); return { routes: r.routes, own: true, map: true }; } catch (e: any) { signal?.throwIfAborted(); last = e; z = n.z - 1; } // a gap at this scale can be closed on a coarser one
  }
  throw last?.noWay ? new Error(t("noWayMap")) : why ?? new Error(t(navigator.onLine ? "routeServerDown" : "noMapHere"));
}
