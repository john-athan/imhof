// Webcams from OpenStreetMap: where one stands, which way it looks and the page that shows its picture. The list ships with the
// app (tools/webcams.ts), so nobody is asked where you are looking. The pictures belong to their operators: Imhof only links to them.
import { bearing, dist, type Pt } from "./geo";

/** Longitude, latitude, the way it looks in degrees or null, a name or nothing, the page. */
export type Row = [number, number, number | null, string, string];
export type Cam = { at: Pt; looks: number | null; name: string; url: string; host: string; m: number; deg: number };
const POINTS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export function looks(tag = ""): number | null {
  const v = tag.trim().toUpperCase(), i = POINTS.indexOf(v); if (i >= 0) return Math.round(i * 22.5);
  const one = /^-?\d+(\.\d+)?$/.exec(v); if (one) return ((Math.round(Number(v)) % 360) + 360) % 360;
  const span = /^(\d+)\s*-\s*(\d+)$/.exec(v); if (!span) return null; const a = Number(span[1]), w = (Number(span[2]) - a + 720) % 360; return w === 0 || w > 180 ? null : Math.round(a + w / 2) % 360; // all around has no direction
}
/** Only pages of the open web: no logins in the address, no bare IP addresses (somebody's own camera), no wind stations. */
export function page(tags: Record<string, string>): string | null {
  const all = [tags["contact:webcam"], tags.webcam, tags["contact:website"], tags.website].flatMap(x => (x ?? "").split(/;(?=\s*http)/)).map(x => x.trim()).filter(x => /^https?:\/\/\S+$/i.test(x) && x.length < 300);
  const ok = all.filter(x => { try { const u = new URL(x); return !u.username && !u.password && !u.port && !/[?&](pwd|pass\w*|usr|user\w*|token|auth)=/i.test(u.search) && /\.[a-z]{2,}$/i.test(u.hostname) && !/(^|\.)(pioupiou\.com|balisemeteo\.com)$/.test(u.hostname); } catch { return false; } });
  return ok.find(x => !/\.(jpe?g|png|gif)(\?|$)/i.test(x)) ?? ok[0] ?? null; // a page says more than the bare picture
}
export function rows(elements: any[]): Row[] {
  const out = new Map<string, Row>();
  for (const e of elements) {
    const t = e.tags ?? {}, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon, url = page(t); if (!url || lat === undefined) continue;
    const r: Row = [Number(lon.toFixed(5)), Number(lat.toFixed(5)), looks(t["camera:direction"] ?? t.direction), (t.name ?? t.description ?? "").replace(/\s+/g, " ").trim().slice(0, 80), url]; out.set(r.join("|"), r);
  }
  return [...out.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[4] < b[4] ? -1 : 1));
}
export function near(all: Row[], at: Pt, km = 15, most = 8): Cam[] {
  const dLat = km / 111, dLon = dLat / Math.max(.05, Math.cos(at[1] * Math.PI / 180));
  return all.filter(r => Math.abs(r[1] - at[1]) < dLat && Math.abs(r[0] - at[0]) < dLon).map(r => ({ at: [r[0], r[1]] as Pt, looks: r[2], name: r[3], url: r[4], host: new URL(r[4]).hostname.replace(/^www\./, ""), m: dist(at, [r[0], r[1]]), deg: bearing(at, [r[0], r[1]]) })).filter(c => c.m < km * 1000).sort((a, b) => a.m - b.m).slice(0, most);
}
