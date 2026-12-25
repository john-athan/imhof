// What other apps send: geo:, google.navigation:, and the web links of the big map services.
import { coordinates } from "./places";
import type { Pt } from "./geo";
export type Appointment = { address: string; arrival: number };
export type Link = { appointment?: Appointment; at?: Pt; zoom?: number; query?: string; to?: string; toAt?: Pt; mode?: "auto" | "bicycle" | "pedestrian" | "transit" };
const pt = (s: string | null | undefined): Pt | null => (s ? coordinates(s.replace("loc:", "")) : null);
function parse(uri: string): Link | null {
  let m: RegExpExecArray | null;
  if ((m = /^geo:(-?[\d.]+),(-?[\d.]+)[^?]*(?:\?(.*))?$/.exec(uri))) {
    const q = new URLSearchParams(m[3] ?? ""), raw = q.get("q"), zoom = Number(q.get("z")) || undefined;
    if (q.has("arrival")) {
      const time = q.get("arrival")!;
      if (!raw?.trim() || raw.length > 512 || /[\u0000-\u001f\u007f]/.test(raw) || !/^[1-9]\d{12}$/.test(time) ||
          q.getAll("arrival").length !== 1 || q.getAll("q").length !== 1) return null;
      return { appointment: { address: raw.trim(), arrival: Number(time) } };
    }
    const named = raw ? /^(-?[\d.]+,\s*-?[\d.]+)\s*(?:\((.*)\))?$/.exec(raw) : null;
    if (named) return { at: pt(named[1]) ?? undefined, query: named[2], zoom };
    if (raw) return { query: raw, zoom, ...(Number(m[1]) || Number(m[2]) ? { at: [Number(m[2]), Number(m[1])] as Pt } : {}) };
    return { at: [Number(m[2]), Number(m[1])], zoom };
  }
  if ((m = /^google\.navigation:(.*)$/.exec(uri))) {
    const q = new URLSearchParams(m[1].replace(/^\/\/\??/, "")), to = q.get("q") ?? q.get("ll") ?? "", at = pt(to);
    return { ...(at ? { toAt: at } : { to }), mode: ({ d: "auto", b: "bicycle", w: "pedestrian", l: "auto" } as any)[q.get("mode") ?? "d"] };
  }
  let u: URL; try { u = new URL(uri); } catch { return uri.trim() ? { query: uri.trim() } : null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const q = u.searchParams, mode = ({ driving: "auto", walking: "pedestrian", bicycling: "bicycle", transit: "transit", d: "auto", w: "pedestrian", r: "transit", c: "bicycle" } as any)[q.get("travelmode") ?? q.get("dirflg") ?? ""];
  const dest = q.get("destination") ?? q.get("daddr"); if (dest) { const at = pt(dest); return { ...(at ? { toAt: at } : { to: dest }), mode }; }
  const exact = /!3d(-?[\d.]+)!4d(-?[\d.]+)/.exec(u.pathname), seen = /@(-?[\d.]+),(-?[\d.]+)(?:,([\d.]+)z)?/.exec(u.pathname), name = /\/place\/([^/@]+)/.exec(u.pathname), dir = /\/dir\/.*?\/([^/@]+)\/(?:@|data|$)/.exec(u.pathname + "/");
  const text = (s: string) => decodeURIComponent(s.replaceAll("+", " "));
  if (exact) return { at: [Number(exact[2]), Number(exact[1])], query: name ? text(name[1]) : undefined };
  if (dir && u.hostname.includes("google")) { const t = text(dir[1]), at = pt(t); return at ? { toAt: at } : { to: t }; }
  const query = q.get("query") ?? q.get("q"), ll = pt(q.get("ll")) ?? pt(query); if (ll) return { at: ll, query: pt(query) ? undefined : query ?? undefined };
  if (query) return { query };
  if (name) return { query: text(name[1]), ...(seen ? { at: [Number(seen[2]), Number(seen[1])] as Pt, zoom: Number(seen[3]) || undefined } : {}) };
  if (seen) return { at: [Number(seen[2]), Number(seen[1])], zoom: Number(seen[3]) || undefined };
  const osm = /map=(\d+)\/(-?[\d.]+)\/(-?[\d.]+)/.exec(u.hash); if (osm) return { at: [Number(osm[3]), Number(osm[2])], zoom: Number(osm[1]) };
  if (q.get("mlat") && q.get("mlon")) return { at: [Number(q.get("mlon")), Number(q.get("mlat"))] };
  return null;
}
const sane = (p?: Pt) => !!p && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[1]) <= 90 && Math.abs(p[0]) <= 180;
/** Links come from any app on the phone: a malformed escape or a latitude of 999 must end as "not understood", never as an exception in the page. */
export function parseLink(uri: string): Link | null {
  let l: Link | null; try { l = parse(uri); } catch { return null; }
  if (!l) return null;
  if (!sane(l.at)) delete l.at;
  if (!sane(l.toAt)) delete l.toAt;
  return l.appointment || l.at || l.toAt || l.query || l.to ? l : null;
}
