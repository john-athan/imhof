export type Pt = [number, number]; // lon, lat
const R = Math.PI / 180, E = 6371008.8;
export function dist(a: Pt, b: Pt): number {
  const s = Math.sin((b[1] - a[1]) * R / 2), t = Math.sin((b[0] - a[0]) * R / 2);
  return 2 * E * Math.asin(Math.sqrt(s * s + Math.cos(a[1] * R) * Math.cos(b[1] * R) * t * t));
}
export function bearing(a: Pt, b: Pt): number {
  const d = (b[0] - a[0]) * R, y = Math.sin(d) * Math.cos(b[1] * R), x = Math.cos(a[1] * R) * Math.sin(b[1] * R) - Math.sin(a[1] * R) * Math.cos(b[1] * R) * Math.cos(d);
  return (Math.atan2(y, x) / R + 360) % 360;
}
/** Google's polyline format; Valhalla uses precision 6, Transitous names its own. */
export function decode(s: string, precision = 6): Pt[] {
  const out: Pt[] = [], f = 10 ** precision; let i = 0, lat = 0, lon = 0;
  const next = () => { let r = 0, sh = 1, b; do { b = s.charCodeAt(i++) - 63; r += (b & 31) * sh; sh *= 32; } while (b >= 32); return r % 2 ? -(r + 1) / 2 : r / 2; };
  while (i < s.length) { lat += next(); lon += next(); out.push([lon / f, lat / f]); }
  return out;
}
export function lengths(line: Pt[]): number[] { const o = [0]; for (let i = 1; i < line.length; i++) o.push(o[i - 1] + dist(line[i - 1], line[i])); return o; }

export type Snap = { at: Pt; along: number; off: number; seg: number; bearing: number };
/** The nearest point of the line within [from, to] metres along it (a loop must not jump to its other half). */
export function snap(line: Pt[], len: number[], p: Pt, from = 0, to = Infinity): Snap {
  let best: Snap = { at: line[0], along: 0, off: Infinity, seg: 0, bearing: 0 }; const k = Math.cos(p[1] * R);
  for (let i = 0; i < line.length - 1; i++) {
    if (len[i + 1] < from || len[i] > to) continue;
    const ax = (line[i][0] - p[0]) * k, ay = line[i][1] - p[1], dx = (line[i + 1][0] - line[i][0]) * k, dy = line[i + 1][1] - line[i][1], q = dx * dx + dy * dy;
    const t = q ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / q)) : 0, off = Math.hypot(ax + t * dx, ay + t * dy) * 111195;
    if (off < best.off) best = { at: [line[i][0] + t * (line[i + 1][0] - line[i][0]), line[i][1] + t * dy], along: len[i] + t * (len[i + 1] - len[i]), off, seg: i, bearing: bearing(line[i], line[i + 1]) };
  }
  return best;
}
export function pointAt(line: Pt[], len: number[], m: number): { at: Pt; bearing: number } {
  let i = 0; while (i < len.length - 2 && len[i + 1] < m) i++;
  const t = Math.max(0, Math.min(1, (m - len[i]) / (len[i + 1] - len[i] || 1)));
  return { at: [line[i][0] + t * (line[i + 1][0] - line[i][0]), line[i][1] + t * (line[i + 1][1] - line[i][1])], bearing: bearing(line[i], line[i + 1]) };
}
