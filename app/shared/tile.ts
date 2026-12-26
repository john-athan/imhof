// Reads a vector tile (Mapbox Vector Tile 2.1): what the map draws is also a list of places and roads.
export type Feature = { id: number; type: number; props: Record<string, any>; parts: [number, number][][] };
export type Layer = { extent: number; features: Feature[] };
const text = new TextDecoder();

export function readTile(b: Uint8Array, want: (layer: string) => boolean): Record<string, Layer> {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength), out: Record<string, Layer> = {}; let p = 0;
  const u = () => { let r = 0, m = 1, x; do { if (p >= b.length) throw new Error("tile cut off"); x = b[p++]; r += (x & 127) * m; m *= 128; } while (x > 127); return r; };
  const z = (n: number) => (n % 2 ? -(n + 1) / 2 : n / 2);
  /** Walks the fields up to `end`; what `f` does not read is skipped. */
  const each = (end: number, f: (field: number) => boolean) => { if (end > b.length) throw new Error("tile cut off"); while (p < end) { const k = u(), w = k & 7; if (f(k >> 3)) continue; if (w === 0) u(); else if (w === 2) { const n = u(); p += n; } else p += w === 1 ? 8 : 4; } };
  const str = () => { const n = u(); p += n; return text.decode(b.subarray(p - n, p)); }, sub = () => { const n = u(); return p + n; };
  each(b.length, k => {
    if (k !== 3) return false; const end = sub(), start = p; let name = "", extent = 4096; const keys: string[] = [], vals: any[] = [], raw: [number, number][] = [];
    each(end, k => (k === 1 ? ((name = str()), true) : false)); if (!want(name)) { p = end; return true; } p = start;
    each(end, k => {
      if (k === 3) keys.push(str()); else if (k === 5) extent = u(); else if (k === 2) { const e = sub(); raw.push([p, e]); p = e; }
      else if (k === 4) { const e = sub(); let v: any = null; each(e, k => { if (k === 1) v = str(); else if (k === 2) { v = d.getFloat32(p, true); p += 4; } else if (k === 3) { v = d.getFloat64(p, true); p += 8; } else if (k === 4 || k === 5) v = u(); else if (k === 6) v = z(u()); else if (k === 7) v = !!u(); else return false; return true; }); vals.push(v); }
      else return false; return true;
    });
    out[name] = { extent, features: raw.map(([a, e]) => {
      const f: Feature = { id: 0, type: 0, props: {}, parts: [] }; p = a;
      each(e, k => {
        if (k === 1) f.id = u(); else if (k === 3) f.type = u(); else if (k === 2) { const e = sub(); while (p < e) { const n = keys[u()]; f.props[n] = vals[u()]; } }
        else if (k === 4) { const e = sub(); let x = 0, y = 0, l: [number, number][] = []; while (p < e) { const c = u(); if ((c & 7) === 7) continue; for (let n = c >> 3; n > 0; n--) { x += z(u()); y += z(u()); if ((c & 7) === 1) f.parts.push((l = [])); l.push([x, y]); } } }
        else return false; return true;
      });
      return f;
    }) };
    p = end; return true;
  });
  return out;
}
/** A place inside a tile, in degrees. */
export const lonLat = (x: number, y: number, n: number): [number, number] => [x / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI];
export type Spot = { z: number; x: number; y: number };
const fx = (lon: number, z: number) => (lon + 180) / 360 * 2 ** z, fy = (lat: number, z: number) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z;
/** The tiles within so many metres of a line of points, the nearest first. */
export function along(points: [number, number][], metres: number, z: number): Spot[] {
  const p = points.map(a => [fx(a[0], z), fy(a[1], z)]), wide = metres / (40075017 * Math.cos(points[0][1] * Math.PI / 180) / 2 ** z), out: (Spot & { d: number })[] = [], n = 2 ** z;
  const x0 = Math.floor(Math.min(...p.map(a => a[0])) - wide), x1 = Math.floor(Math.max(...p.map(a => a[0])) + wide), y0 = Math.max(0, Math.floor(Math.min(...p.map(a => a[1])) - wide)), y1 = Math.min(n - 1, Math.floor(Math.max(...p.map(a => a[1])) + wide));
  if ((x1 - x0) * (y1 - y0) > 40000) return [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    let d = Infinity; for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, near = (s: number) => Math.hypot(Math.max(x - a[0] - s * dx, 0, a[0] + s * dx - x - 1), Math.max(y - a[1] - s * dy, 0, a[1] + s * dy - y - 1)); d = Math.min(d, near(0), near(1), near(q ? Math.max(0, Math.min(1, ((x + .5 - a[0]) * dx + (y + .5 - a[1]) * dy) / q)) : 0)); }
    if (d <= wide) out.push({ z, x: (x % n + n) % n, y, d });
  }
  return out.sort((a, b) => a.d - b.d).map(({ z, x, y }) => ({ z, x, y }));
}
