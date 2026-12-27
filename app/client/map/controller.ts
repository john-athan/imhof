// The one place that touches the MapLibre map. Svelte state goes in through the functions below, the map's own events
// come back through `events`.
import { Map as GLMap, Marker, setWorkerUrl, LngLatBounds, type GeoJSONSource, type MapGeoJSONFeature } from "maplibre-gl";
import { buildStyle, type Base } from "./style";
import { installImages, pinSvg } from "./images";
import { forgetLight, paintShadows } from "./shadows";
import { skyLayer } from "./sky";
import { snowAt } from "./snow";
import { weatherOver, type Field } from "./weather";
import { installProtocols, tileTemplate } from "./tiles";
import { PALETTES, type Palette } from "../../shared/light";
import { lightAt, sun, type Light } from "../../shared/sun";
import type { Pt } from "../../shared/geo";
import type { Route } from "../../shared/routes";
import { modeColor } from "../../shared/routes";
import type { Place } from "../../shared/places";
import type { Photo } from "../../shared/point";
import type { Cam } from "../../shared/webcams";
import { nameKeys } from "../../shared/i18n";
import type { Snow } from "../../shared/snow";

declare const __MAP_WORKER__: string;
export type Look = { base: Base; relief3d: boolean; transit: boolean; snow: boolean; weather: boolean; light: Light };
type Events = { tapPoi: (f: MapGeoJSONFeature, at: Pt) => void; tapMap: (at: Pt) => void; hold: (at: Pt) => void; moved: () => void; dragged: () => void; tapResult: (p: Place) => void; tapRoute: (i: number) => void; view: (bearing: number, pitch: number, zoom: number, lat: number) => void; snow: (s: Snow | null | "looking") => void; weather: (w: Field | null) => void };

export let map: GLMap;
let look: Look, tiles = "", palette: Palette, events: Events, clockNow: () => Date = () => new Date();
const POI = ["poi-0", "poi-1", "poi-2", "poi-3", "stop", "peak", "airport", "parkname"], PLACES = ["city-1", "city-2", "city-3", "town", "village", "suburb", "hamlet", "waterpoint", "waterline"];

const RISE = 1.15;
const style = () => buildStyle({ p: palette, base: look.base, transit: look.transit, night: look.light === "nacht", tiles, terrain: true, exaggeration: look.relief3d ? RISE : 0, snow: look.snow ? snow?.line : undefined, sun: sunny() });
export const pal = () => palette;

export async function create(el: HTMLElement, l: Look, ev: Events, now: () => Date) {
  look = l; events = ev; clockNow = now; palette = PALETTES[l.light];
  setWorkerUrl(__MAP_WORKER__); installProtocols(); tiles = await tileTemplate();
  const at = JSON.parse(localStorage.getItem("imhof.view") ?? "null") as { c: Pt; z: number; b: number; p: number } | null;
  map = new GLMap({ container: el, style: style(), center: at?.c ?? [10.2, 47.6], zoom: at?.z ?? 2.2, bearing: at?.b ?? 0, pitch: at?.p ?? 0, maxPitch: 78, attributionControl: false, fadeDuration: 180, maxZoom: 20.5, pixelRatio: Math.min(devicePixelRatio, 2.5), canvasContextAttributes: { antialias: devicePixelRatio < 2 }, refreshExpiredTiles: false, rollEnabled: false } as any);
  (globalThis as any).__map = map; performance.mark("map");
  map.once("render", () => performance.mark("render")); map.once("load", () => performance.mark("load")); map.once("idle", () => performance.mark("idle"));
  installImages(map); space();
  map.on("error", e => { if (!/abort|Failed to fetch|NetworkError/i.test(String(e.error?.message))) console.warn("map:", e.error?.message); });
  map.on("click", e => {
    const box: any = [[e.point.x - 12, e.point.y - 12], [e.point.x + 12, e.point.y + 12]], have = (ids: string[]) => ids.filter(i => map.getLayer(i));
    const alt = map.queryRenderedFeatures(box, { layers: have(["x-alt"]) })[0]; if (alt) return events.tapRoute(Number(alt.properties.i));
    const f = map.queryRenderedFeatures(box, { layers: have(POI) })[0] ?? map.queryRenderedFeatures(e.point, { layers: have(PLACES) })[0];
    if (f) events.tapPoi(f, (f.geometry.type === "Point" ? f.geometry.coordinates : [e.lngLat.lng, e.lngLat.lat]) as Pt); else events.tapMap([e.lngLat.lng, e.lngLat.lat]);
  });
  let hold: any; const stopHold = () => clearTimeout(hold);
  map.on("contextmenu", e => events.hold([e.lngLat.lng, e.lngLat.lat]));
  map.on("touchstart", e => { stopHold(); if (e.originalEvent.touches.length === 1) hold = setTimeout(() => { navigator.vibrate?.(12); events.hold([e.lngLat.lng, e.lngLat.lat]); }, 560); });
  for (const t of ["touchend", "touchcancel", "touchmove", "dragstart", "zoomstart", "pitchstart"] as const) map.on(t as any, stopHold);
  map.on("dragstart", () => events.dragged());
  map.on("rotatestart", e => { if (e.originalEvent) events.dragged(); });
  map.on("move", () => events.view(map.getBearing(), map.getPitch(), map.getZoom(), map.getCenter().lat));
  map.on("moveend", () => { const c = map.getCenter(); localStorage.setItem("imhof.view", JSON.stringify({ c: [c.lng, c.lat], z: map.getZoom(), b: map.getBearing(), p: map.getPitch() })); events.moved(); findSnow(); findWeather(); });
  map.on("idle", shadows); map.on("zoom", space);
  setInterval(shadows, 60000);
  await new Promise<void>(ok => map.once("load", () => ok()));
  events.view(map.getBearing(), map.getPitch(), map.getZoom(), map.getCenter().lat); findSnow(); findWeather(); setInterval(findWeather, 60000);
}
/** Around the globe the page shows through: night sky when far out. */
function space() { const z = map.getZoom(), el = map.getContainer(); el.style.setProperty("--space", String(Math.max(0, Math.min(1, (6 - z) / 2)))); }
let lastShadow = "";
function shadows() {
  const c = map.getCenter(), n = clockNow(), key = [c.lng.toFixed(4), c.lat.toFixed(4), map.getZoom().toFixed(1), Math.floor(n.getTime() / 60000), look.base, look.light, field?.at, look.weather].join();
  if (key === lastShadow) return; lastShadow = key;
  if (look.base === "luftbild" || !map.isStyleLoaded() && !map.getSource("x-shadow")) return;
  paintShadows(map, sun(n, c.lat, c.lng), palette.castOpacity * sunny());
}
export const refreshShadows = () => { lastShadow = ""; shadows(); };
/** The clock moved: another sun, and perhaps the weather of another hour. */
export function timeChanged() { if (!map) return; refreshShadows(); findWeather(); }

export function setLook(l: Look) {
  const change = JSON.stringify(l) !== JSON.stringify(look); if (!change || !map) return;
  const snowOn = l.snow && !look.snow, weatherOn = l.weather && !look.weather; look = l; palette = PALETTES[l.light]; restyle(); if (snowOn) findSnow(); if (weatherOn) findWeather();
}
function restyle() {
  painted = sunny();
  map.setStyle(style(), { diff: true, transformStyle: (prev: any, next: any) => { for (const k of Object.keys(prev?.sources ?? {})) if (k.startsWith("x-")) next.sources[k] = prev.sources[k]; return next; } } as any);
  skyOn(); lastShadow = ""; forgetLight(); repaintMarkers(); map.once("idle", () => { shadows(); if (guiding) guideMode(true); });
}
/* ---- snow ---- */
let snow: Snow | null = null, snowKey = "", snowStop: AbortController | null = null;
/** Looks up the snow line around the middle of the map, again after some kilometres. */
async function findSnow() {
  const c = map.getCenter(); if (!look.snow || map.getZoom() < 8) return;
  const key = `${(c.lng * 8).toFixed(0)},${(c.lat * 12).toFixed(0)}`; if (key === snowKey) return;
  snowKey = key; snowStop?.abort(); const stop = (snowStop = new AbortController()); events.snow("looking");
  try { const s = await snowAt([c.lng, c.lat], stop.signal); if (stop.signal.aborted) return; snow = s; if (!s) snowKey = ""; } catch { if (stop.signal.aborted) return; snow = null; snowKey = ""; }
  events.snow(snow); if (look.snow) restyle();
}
/* ---- weather ---- */
let field: Field | null = null, weatherStop: AbortController | null = null, painted = 1;
/** How much of the light comes straight from the sun, in fifths so that the style is not rebuilt for a trifle. */
const sunny = () => (look.weather && field ? Math.round(field.sun * 5) / 5 : 1);
/** The hour the map shows, or null when that is now. */
const hour = () => { const t = clockNow().getTime(); return Math.abs(t - Date.now()) < 1800000 ? null : Math.round(t / 3600000) * 3600000; };
/** Asks again after fifteen minutes, for another hour, or once the map has left the middle of what was asked. */
async function findWeather() {
  const z = map.getZoom(); if (!look.weather || z < 8 || document.hidden) return;
  const c = map.getCenter(), el = map.getContainer(), side = Math.max(8 / 40000, Math.max(el.clientWidth, el.clientHeight) * 2.2 / (512 * 2 ** z)), x = (c.lng + 180) / 360, y = (1 - Math.asinh(Math.tan(c.lat * Math.PI / 180)) / Math.PI) / 2;
  const h = hour(); if (field && field.hour === h && Date.now() - field.at < 900000 && Math.hypot(x - field.x, y - field.y) < Math.min(field.side, side) * .2 && side < field.side * 1.8 && side > field.side / 3) return;
  weatherStop?.abort(); const stop = (weatherStop = new AbortController());
  try { const f = await weatherOver(x, y, side, h, stop.signal); if (stop.signal.aborted) return; field = f; } catch { if (stop.signal.aborted) return; if (field && (field.hour !== h || Date.now() - field.at > 3600000)) field = null; }
  events.weather(field); if (sunny() !== painted) restyle(); else { skyOn(); refreshShadows(); } map.triggerRepaint();
}
function skyOn() {
  const on = look.weather && field !== null && !reduce.matches, there = !!map.getLayer("x-sky");
  if (on && !there) map.addLayer(skyLayer(() => { const c = map.getCenter(); return { field, exaggeration: look.relief3d ? RISE : 0, night: look.light === "nacht", sun: sun(clockNow(), c.lat, c.lng), shade: palette.castShadow, dark: palette.castOpacity * (.4 + .6 * (field?.sun ?? 1)) }; }), map.getStyle().layers.find(l => l.type === "symbol")?.id);
  else if (!on && there) map.removeLayer("x-sky");
}
export function lightHere(now: Date): Light { const c = map ? map.getCenter() : { lat: 47.6, lng: 10.2 }; return lightAt(sun(now, c.lat, c.lng)); }
export const sunHere = (now: Date) => sun(now, map.getCenter().lat, map.getCenter().lng);

/* ---- camera ---- */
let pad = { top: 80, bottom: 120, left: 24, right: 24 };
export function setPadding(p: Partial<typeof pad>) { pad = { ...pad, ...p }; }
/** Where the free part of the map has its middle. An offset, not the map's own padding: that would stay and add up. */
const off = (): [number, number] => [(pad.left - pad.right) / 2, (pad.top - pad.bottom) / 2];
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
/** Shows a point. Far away the camera climbs and comes down again, like looking up from one sheet and down at the next. */
export function show(at: Pt, zoom = 16, pitch?: number) {
  const z = Math.max(zoom, 0);
  if (reduce.matches) map.easeTo({ center: at, zoom: z, offset: off(), duration: 0 }); else map.flyTo({ center: at, zoom: z, ...(pitch !== undefined ? { pitch } : {}), offset: off(), speed: 1.6, curve: 1.45, maxDuration: 3800 });
}
export function fit(pts: Pt[], max = 16.5) {
  if (!pts.length) return; const b = new LngLatBounds(pts[0], pts[0]); for (const p of pts) b.extend(p);
  map.fitBounds(b, { padding: { top: pad.top + 30, bottom: pad.bottom + 30, left: pad.left + 30, right: pad.right + 30 }, maxZoom: max, duration: reduce.matches ? 0 : 900, pitch: 0, bearing: 0 });
}
export function north() { map.easeTo({ bearing: 0, pitch: 0, duration: 500 }); }
export function tilt() { const flat = map.getPitch() < 20; map.easeTo({ pitch: flat ? 62 : 0, zoom: flat ? Math.max(map.getZoom(), 11.5) : map.getZoom(), duration: 900 }); }
export function zoomBy(d: number) { map.easeTo({ zoom: map.getZoom() + d, duration: 260 }); }
export const center = (): Pt => { const c = map.getCenter(); return [c.lng, c.lat]; };
export const radiusKm = (): number => { const b = map.getBounds(); return Math.min(25, b.getNorthEast().distanceTo(b.getSouthWest()) / 2000); };
export const box = (): [number, number, number, number] => { const b = map.getBounds(); return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]; };
export function watchBox(update: () => void) {
  update();
  map.on("moveend", update);
  return () => { map.off("moveend", update); };
}

/* ---- markers ---- */
const el = (cls: string, html = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; return d; };
let pin: Marker | null = null, puck: Marker | null = null, results: Marker[] = [], ends: Marker[] = [], pinAt: Pt | null = null;
export function setPin(at: Pt | null) { pin?.remove(); pin = null; pinAt = at; if (at) pin = new Marker({ element: el("pin", pinSvg(palette.ui.accent)), anchor: "bottom" }).setLngLat(at).addTo(map); }
function repaintMarkers() { if (pinAt) setPin(pinAt); }
export function setResults(list: Place[], icon: string, color: string) {
  results.forEach(m => m.remove()); results = list.map((p, i) => { const d = el("hit", `<svg viewBox="0 0 15 15" aria-hidden="true"><path d="${icon}"/></svg>`); d.style.setProperty("--c", color); d.title = p.name; d.style.zIndex = String(100 - i); d.addEventListener("click", e => { e.stopPropagation(); events.tapResult(p); }); return new Marker({ element: d }).setLngLat(p.at).addTo(map); });
}
/** Photos stand on the map where they were taken. Where two would overlap the nearer one to the point wins, the other waits as a dot. */
let shots: { m: Marker; at: Pt }[] = [], thinning = 0;
export function setPhotos(list: Photo[], open: (i: number) => void) {
  shots.forEach(x => x.m.remove()); map?.off("zoom", thinSoon); map?.off("moveend", thinSoon);
  shots = list.map((p, i) => { const d = document.createElement("button"); d.className = "shot"; d.setAttribute("aria-label", p.title); d.append(Object.assign(new Image(), { src: p.thumb, alt: "", loading: "lazy", draggable: false })); d.style.zIndex = String(60 - i); d.addEventListener("click", e => { e.stopPropagation(); open(i); }); return { m: new Marker({ element: d, anchor: "bottom" }).setLngLat(p.at).addTo(map), at: p.at }; });
  if (list.length) { map.on("zoom", thinSoon); map.on("moveend", thinSoon); thin(); }
}
const thinSoon = () => { if (!thinning) thinning = requestAnimationFrame(() => { thinning = 0; thin(); }); };
function thin() {
  const taken: { x: number; y: number }[] = [...(pinAt ? [map.project(pinAt)] : []), ...ends.map(m => map.project(m.getLngLat()))];
  for (const { m, at } of shots) { const p = map.project(at), free = taken.every(q => Math.abs(q.x - p.x) > 58 || Math.abs(q.y - p.y) > 60); if (free) taken.push(p); m.getElement().classList.toggle("dot", !free); }
}
/** Webcams: a lens, and the wedge of what it sees, which turns with the map. */
let cams: Marker[] = [];
export function setCams(list: Cam[], open: (c: Cam) => void) {
  cams.forEach(m => m.remove()); cams = list.map((c, i) => { const d = document.createElement("button"); d.className = "cam"; d.setAttribute("aria-label", c.name || c.host); d.style.zIndex = String(40 - i); d.innerHTML = `<svg viewBox="-32 -32 64 64" aria-hidden="true">${c.looks === null ? "" : `<path d="M0 0-15-29A33 33 0 0 1 15-29Z"/>`}<circle r="12"/><circle r="5.5"/><circle r="2"/></svg>`; d.addEventListener("click", e => { e.stopPropagation(); open(c); }); return new Marker({ element: d, rotationAlignment: "map", rotation: c.looks ?? 0 }).setLngLat(c.at).addTo(map); });
}
export const flyTo = (at: Pt) => show(at, Math.max(map.getZoom(), 15));
/** What the map paints under a point: kinds of ground, and the names of protected areas. */
export function coverAt(at: Pt): { kinds: string[]; parks: string[] } {
  const f = map.queryRenderedFeatures(map.project(at), { layers: ["cover", "use", "park", "water"].filter(l => map.getLayer(l)) }), name = (q: any) => nameKeys().map(k => q[k]).find(Boolean);
  return { kinds: [...new Set(f.filter(x => x.sourceLayer !== "park").map(x => (x.sourceLayer === "water" ? "water" : String(x.properties.class))))], parks: [...new Set(f.filter(x => x.sourceLayer === "park").map(x => name(x.properties)).filter(Boolean))] };
}
export function setEnds(list: { at: Pt; label: string; last: boolean }[]) { ends.forEach(m => m.remove()); ends = list.map(e => new Marker({ element: el("end" + (e.last ? " last" : ""), e.label), anchor: "center" }).setLngLat(e.at).addTo(map)); }

/* ---- position ---- */
let shown: Pt | null = null, anim = 0;
export function setPosition(at: Pt | null, acc: number, heading: number | null, guide: boolean) {
  if (!at) { puck?.remove(); puck = null; shown = null; return; }
  if (!puck) { puck = new Marker({ element: el("puck", `<i></i><b></b><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 33 35 20 28.5 7 35Z"/></svg>`), rotationAlignment: "map", pitchAlignment: "map" }).setLngLat(at).addTo(map); shown = at; }
  const e = puck.getElement(); e.classList.toggle("guide", guide); e.classList.toggle("has-heading", heading !== null);
  if (heading !== null) puck.setRotation(heading);
  cancelAnimationFrame(anim); const from = shown ?? at, t0 = performance.now(), jump = Math.hypot(at[0] - from[0], at[1] - from[1]) > .004 || reduce.matches, dur = guide ? 950 : 500;
  const step = (t: number) => { const k = jump ? 1 : Math.min(1, (t - t0) / dur); shown = [from[0] + (at[0] - from[0]) * k, from[1] + (at[1] - from[1]) * k]; puck?.setLngLat(shown); if (k < 1) anim = requestAnimationFrame(step); };
  step(t0);
  const src = map.getSource("x-acc") as GeoJSONSource | undefined;
  src?.setData(acc > 25 && !guide ? circle(at, Math.min(acc, 3000)) : { type: "FeatureCollection", features: [] });
}
const circle = (c: Pt, r: number): any => { const k = 111320, ring: Pt[] = []; for (let i = 0; i <= 48; i++) { const a = i / 24 * Math.PI; ring.push([c[0] + Math.cos(a) * r / (k * Math.cos(c[1] * Math.PI / 180)), c[1] + Math.sin(a) * r / k]); } return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } }; };
export function followGuide(at: Pt, bearing: number, speed: number | null, toNext: number, walk: boolean) {
  // closer in before a turn, further out at speed
  const v = speed ?? 5, zoom = walk ? 17.8 : toNext < 220 ? 17.4 : Math.max(15, 17.1 - v / 18), h = map.getContainer().clientHeight;
  map.easeTo({ center: at, bearing, pitch: walk ? 48 : 60, zoom, duration: 1000, easing: t => t, offset: [(pad.left - pad.right) / 2, h * .17] });
}
export function followPlace(at: Pt, heading: number | null) { map.easeTo({ center: at, ...(heading !== null ? { bearing: heading } : {}), duration: 600, offset: off() }); }

/* ---- route ---- */
const feature = (line: Pt[], p: any): any => ({ type: "Feature", properties: p, geometry: { type: "LineString", coordinates: line } });
export function setRoutes(list: Route[], chosen: number) {
  const f: any[] = [];
  list.forEach((r, i) => { if (i !== chosen && !r.legs) f.push(feature(r.line, { kind: "alt", i })); });
  const r = list[chosen];
  if (r?.legs) for (const l of r.legs) f.push(feature(l.shape, { kind: l.mode === "WALK" ? "walk" : "leg", color: l.color ?? modeColor(l.mode) })); else if (r) f.push(feature(r.line, { kind: r.mode === "pedestrian" ? "walk" : "main" }));
  (map.getSource("x-route") as GeoJSONSource)?.setData({ type: "FeatureCollection", features: f });
}
/** While guiding: what lies behind turns pale. */
export function setDone(r: Route, along: number, at: Pt) {
  let i = 0; while (i < r.len.length && r.len[i] <= along) i++;
  const f = [feature([at, ...r.line.slice(i)], { kind: "main" })]; if (i > 0) f.unshift(feature([...r.line.slice(0, i), at], { kind: "done" }));
  (map.getSource("x-route") as GeoJSONSource)?.setData({ type: "FeatureCollection", features: f });
}
/** While guiding, the walls step back and most badges go: what counts is the road. */
let guiding = false;
export function guideMode(on: boolean) {
  guiding = on;
  if (map.getLayer("house") && look.base !== "luftbild") map.setPaintProperty("house", "fill-extrusion-opacity", on ? .5 : 1);
  for (const id of ["poi-0", "poi-1", "poi-2", "poi-3", "house-no", "suburb"]) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "none" : "visible");
}
