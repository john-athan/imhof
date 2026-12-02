// The shadows the buildings cast right now: each footprint is pushed along the sun's direction by its height, and the
// sweep (footprint edges as quads, plus the far footprint) becomes one flat extrusion layer. As an extrusion layer is
// blended as a whole, overlapping shadows do not darken twice.
import type { Map as M, GeoJSONSource } from "maplibre-gl";
import type { Sun } from "../../shared/sun";

type Ring = [number, number][];
const M_LAT = 111320;

/** Metres east and north that the top of a wall `h` high is displaced on the ground; null when there is no shadow. */
export function throwOf(s: Sun, h: number): [number, number] | null {
  if (s.altitude < 1.5) return null;
  const len = Math.min(h / Math.tan(s.altitude * Math.PI / 180), 220), a = (s.azimuth + 180) * Math.PI / 180;
  return [Math.sin(a) * len, Math.cos(a) * len];
}
const area = (r: Ring) => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return a / 2; };
const ccw = (r: Ring): Ring => (area(r) < 0 ? r.slice().reverse() : r);

export function sweep(ring: Ring, dx: number, dy: number): Ring[] {
  const out: Ring[] = [ccw(ring.map(([x, y]) => [x + dx, y + dy] as [number, number]))];
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i], b = ring[i + 1];
    // only edges that face away from the light sweep new ground; the others repeat it
    if (Math.abs((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) < 1e-16) continue;
    out.push(ccw([a, b, [b[0] + dx, b[1] + dy], [a[0] + dx, a[1] + dy], a]));
  }
  return out;
}

const LIMIT = 2600;
let lit = "";
/** A new style brings its own light; the sun has to be set again. */
export const forgetLight = () => { lit = ""; };
export function paintShadows(map: M, s: Sun, opacity: number) {
  const src = map.getSource("x-shadow") as GeoJSONSource | undefined;
  if (!src || !map.getLayer("x-shadow")) return;
  // the walls are lit by the same sun
  const polar = Math.max(25, Math.min(50, 90 - s.altitude)), key = `${Math.round(s.azimuth / 4)},${Math.round(polar / 4)}`;
  if (s.altitude > 0 && lit !== key) { lit = key; map.setLight({ ...(map.getLight() as any), anchor: "map", position: [1.3, Math.round(s.azimuth), polar] }); }
  const strength = opacity * Math.min(1, Math.max(0, (s.altitude - 1.5) / 5));
  if (map.getZoom() < 14.7 || strength < .01) { map.setPaintProperty("x-shadow", "fill-extrusion-opacity", 0); return; }
  const seen = new Set<string>(), features: any[] = [], b = map.getBounds(), k = Math.cos(map.getCenter().lat * Math.PI / 180);
  for (const f of map.querySourceFeatures("omt", { sourceLayer: "building" })) {
    if (features.length >= LIMIT) break;
    const h = Number(f.properties.render_height ?? 6), t = throwOf(s, h);
    if (!t || h < 2) continue;
    const g = f.geometry as any, polys: Ring[][] = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polys) {
      const ring = poly[0]; if (!ring || ring.length < 4 || ring.length > 160) continue;
      const [x, y] = ring[0]; if (!b.contains([x, y])) continue;
      const key = `${x.toFixed(6)},${y.toFixed(6)},${h}`; if (seen.has(key)) continue; seen.add(key);
      features.push({ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: sweep(ring, t[0] / (M_LAT * k), t[1] / M_LAT).map(r => [r]) } });
    }
  }
  src.setData({ type: "FeatureCollection", features });
  map.setPaintProperty("x-shadow", "fill-extrusion-opacity", strength);
}
