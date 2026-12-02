// Routes for car, bicycle and foot: computed here when the saved region covers the trip, by the open server otherwise
// (unless that is switched off).
import { drive, type Avoid, type Mode, type Route } from "../../shared/routes";
import type { Pt } from "../../shared/geo";
declare const __ROUTER_WORKER__: string;
export type RegionInfo = { name: string; built: string; box: [number, number, number, number]; bytes: number };
let worker: Worker | null = null, n = 0; const open = new Map<number, { ok: (v: any) => void; no: (e: any) => void; step?: (n: number) => void }>();
function ask(m: any, step?: (n: number) => void): Promise<any> {
  if (!worker) { worker = new Worker(__ROUTER_WORKER__, { type: "module" }); worker.onmessage = ({ data }) => { const w = open.get(data.id); if (!w) return; if (data.progress !== undefined) return w.step?.(data.progress); open.delete(data.id); data.error ? w.no(Object.assign(new Error(data.error), { noWay: data.noWay })) : w.ok(data.ok); }; worker.onerror = () => { open.forEach(w => w.no(new Error("Der Router ist abgestürzt."))); open.clear(); worker?.terminate(); worker = null; }; }
  return new Promise((ok, no) => { const id = ++n; open.set(id, { ok, no, step }); worker!.postMessage({ id, ...m }); });
}
let region: RegionInfo | null | undefined;
export async function getRegion(): Promise<RegionInfo | null> { return region !== undefined ? region : (region = await ask({ kind: "open" }).catch(() => null)); }
export async function takeRegion(file: Blob, step: (n: number) => void): Promise<RegionInfo> { await navigator.storage?.persist?.(); return (region = await ask({ kind: "take", file }, step)); }
export async function dropRegion() { await ask({ kind: "drop" }); region = null; }

const inside = (g: RegionInfo, p: Pt) => p[0] > g.box[0] && p[0] < g.box[2] && p[1] > g.box[1] && p[1] < g.box[3];
/** The server first. Our own router steps in without net, when the server fails, refuses or takes too long, or when it
 *  is switched off, as far as the saved region reaches. If neither can, the server's reason is the one that is told. */
export async function roads(points: Pt[], mode: Exclude<Mode, "transit">, avoid: Avoid, heading: number | undefined, signal: AbortSignal | undefined, server: boolean, alternatives = 2): Promise<{ routes: Route[]; own: boolean }> {
  const g = await getRegion(), mine = !!g && points.every(p => inside(g, p)); signal?.throwIfAborted(); let why: any = null;
  if (server && navigator.onLine) {
    const slow = AbortSignal.timeout(mine ? 7000 : 25000);
    try { return { routes: await drive(points, mode, avoid, heading, signal ? AbortSignal.any([signal, slow]) : slow), own: false }; }
    catch (e: any) { signal?.throwIfAborted(); why = e.name === "TimeoutError" || e.name === "AbortError" || e.name === "TypeError" ? new Error("Der Routenserver antwortet gerade nicht.") : e; }
  }
  if (mine) try { const r = await ask({ kind: "route", points: points.map(p => [p[0], p[1]]), mode, avoid: { ...avoid }, heading, alternatives }); signal?.throwIfAborted(); return { routes: r.routes, own: true }; } catch (e: any) { signal?.throwIfAborted(); throw why ?? e; }
  throw why ?? new Error(!g ? (navigator.onLine ? "Der Routenserver ist ausgeschaltet, und es ist keine Region gespeichert." : "Ohne Netz und ohne gespeicherte Region lässt sich keine Route berechnen.") : `Das liegt außerhalb der gespeicherten Region (${g.name}).`);
}
