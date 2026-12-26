import { s, go, home, toast, remember, keep } from "./state.svelte";
import * as C from "../map/controller";
import * as N from "./native";
import * as P from "../../shared/places";
import { departures, transit, type Mode, type Route } from "../../shared/routes";
import { Detour, Guide, remaining, type Fix } from "../../shared/nav";
import { dist, lengths, pointAt, type Pt } from "../../shared/geo";
import { roads } from "./routing";
import * as F from "./fallback";
import { around } from "./around.svelte";
import { heights, landFar } from "../map/heights";
import { weatherAlong } from "../map/weather";
import { ahead, gist, graded, pace, spots, timetable } from "../../shared/ahead";
import { daylight } from "../../shared/daylight";
import { meters, minutes, clock } from "../../shared/format";
import { CATEGORIES, categoryName, kindName } from "../../shared/names";
import { lang, nameKeys, t } from "../../shared/i18n";
import { makiPath } from "../map/images";
import { parseLink } from "../../shared/links";
import { isNamedPin, namedPin } from "../../shared/bookmarks";
import { firstChoice, routeOrigin } from "../../shared/journey";
import * as H from "./hike";
import type { MapGeoJSONFeature } from "maplibre-gl";

/* ---- time and light ---- */
/** The hour the map shows: the slider's, else the start of the walk or ride on the screen, else now. */
export function now(): Date { const d = (s.view === "route" || s.view === "steps" || (s.view === "hike" && s.picked)) && ownPace() && s.when ? new Date(s.when) : new Date(); if (s.minute !== null) d.setHours(0, s.minute, 0, 0); return d; }
export const look = (): C.Look => ({ base: s.base, relief3d: s.relief3d, transit: s.transit, snow: s.snow, weather: s.weather, light: s.light });
export function updateLight() { s.light = s.lightChoice === "auto" || s.minute !== null ? C.lightHere(now()) : s.lightChoice; }

/* ---- position ---- */
let wantCenter = false;
export function locate() {
  N.startLocation(); C.map.stop();
  if (!s.fix) { wantCenter = true; s.follow = "place"; if (s.denied) toast(t("locationDenied")); return; }
  if (s.follow === "place" && s.heading === null) { s.heading = C.map.getBearing(); N.watchHeading(true); return; }
  if (s.heading !== null) { s.heading = null; N.watchHeading(false); C.north(); return; }
  s.follow = "place"; C.show(s.fix.at, Math.max(C.map.getZoom(), 16));
}
export function onFix(f: Fix) {
  s.fix = f; s.denied = false;
  if (s.view === "guide" && guide) {
    if (!s.sim) return guideStep(f);
    return;
  }
  const moving = f.speed !== null && f.speed > 1.2 ? f.heading : null;
  C.setPosition(f.at, f.acc, s.heading ?? moving, false);
  if (wantCenter) { wantCenter = false; C.show(f.at, 16); } else if (s.follow === "place") C.followPlace(f.at, s.heading);
}
export function onHeading(d: number) { if (s.view === "guide") return; s.heading = d; if (s.fix) C.setPosition(s.fix.at, s.fix.acc, d, false); if (s.follow === "place") C.map.easeTo({ bearing: d, duration: 180 }); }
export function stopFollow() { if (s.follow !== "off" && s.view !== "guide") { s.follow = "off"; if (s.heading !== null) { s.heading = null; N.watchHeading(false); } } else if (s.view === "guide") s.follow = "off"; }

/* ---- search ---- */
let ctl: AbortController | null = null, timer: any;
const fresh = () => { ctl?.abort(); return (ctl = new AbortController()).signal; };
export function type(q: string) {
  s.query = q; s.category = null; clearTimeout(timer); s.searchError = "";
  if (q.trim().length < 2) { ctl?.abort(); s.found = []; s.searching = false; return; }
  s.searching = true; timer = setTimeout(() => find(q), 170);
}
export async function find(q: string): Promise<P.Place[]> {
  const sig = fresh();
  // without the search service: what somebody saved or opened, and then what the map itself knows
  const mine = () => [...new Map([s.home, s.work, s.parked, ...s.saved, ...s.recent].filter((p): p is P.Place => !!p && `${p.name} ${p.address}`.toLowerCase().includes(q.trim().toLowerCase())).map(p => [p.id, p])).values()];
  try {
    const { list, map } = await F.search(q, C.center(), C.map.getZoom(), sig); if (sig.aborted) return [];
    const known = map ? mine() : []; s.found = [...known, ...list.filter(p => !known.some(k => k.id === p.id))]; s.searching = false; s.searchError = map ? t(s.found.length ? (navigator.onLine ? "fromMap" : "fromMapOffline") : "notOnMap", { q }) : s.found.length ? "" : t("nothingFound", { q }); return s.found;
  } catch (e: any) { if (e.name === "AbortError" || sig.aborted) return []; s.searching = false; s.found = mine(); s.searchError = navigator.onLine ? t("searchDown") : t("searchOffline"); return s.found; }
}
export async function submit() { if (!s.query.trim()) return; const r = s.found.length ? s.found : await find(s.query); if (r.length === 1) open(r[0]); else if (r.length) showResults(r, "marker", C.pal().ui.accent); }
function showResults(r: P.Place[], icon: string, color: string) { s.typing = false; go("results", "half"); C.setPin(null); C.setResults(r, makiPath(icon), color); requestAnimationFrame(() => C.fit(r.slice(0, 20).map(p => p.at))); }
export async function browse(id: string, keepView = false) {
  const c = CATEGORIES.find(x => x.id === id)!; s.category = id; s.query = categoryName(c.id); s.typing = false; s.searching = true; s.searchError = ""; s.dirty = false; s.found = [];
  if (s.view !== "results") go("results", "half");
  try {
    const { list: r, map } = await F.ofKind(c.tags, C.center(), C.radiusKm(), fresh()); s.found = r; s.searching = false;
    s.searchError = map ? t(r.length ? (navigator.onLine ? "fromMap" : "fromMapOffline") : "notOnMapKind") : r.length ? "" : t("nothingNear"); C.setPin(null); C.setResults(r, makiPath(c.icon), c.color);
    if (!keepView && r.length) C.fit(r.slice(0, 16).map(p => p.at));
  } catch (e: any) { if (e.name !== "AbortError") { s.searching = false; s.searchError = t(navigator.onLine ? "searchDown" : "noMapHere"); } }
}
export function clear() { ctl?.abort(); s.query = ""; s.category = null; s.found = []; s.searchError = ""; s.searching = false; s.typing = false; s.place = null; C.setPin(null); C.setResults([], "", ""); home(); }

/* ---- places ---- */
let detailRun = 0;
export function open(p: P.Place, fly = true, sharedPin = false) {
  if (sharedPin) s.editing = null;
  if (s.editing !== null) return setStop(s.editing, p);
  sharedPin ||= isNamedPin(p);
  s.typing = false; s.place = p; s.details = null; s.departures = null; s.detailsLoading = !sharedPin;
  s.sharedPin = sharedPin; go("place", "half"); C.setPin(p.at); s.follow = "off";
  if (fly) requestAnimationFrame(() => p.box && (p.box[2] - p.box[0] > .02) ? C.fit([[p.box[0], p.box[1]], [p.box[2], p.box[3]]], 15) : C.show(p.at, Math.max(C.map.getZoom(), p.key === "place" ? 13 : 16.2)));
  if (sharedPin) { detailRun++; return; }
  remember($state_snapshot(p));
  learn(p);
}
const $state_snapshot = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
async function learn(p: P.Place) {
  const run = ++detailRun, mine = () => run === detailRun;
  const stop = p.key === "railway" || p.key === "public_transport" || ["bus_stop", "bus_station", "station", "subway", "tram_stop", "halt"].includes(p.value ?? "");
  if (stop) departures(p.at, p.name).then(d => { if (mine()) s.departures = d; }).catch(() => {});
  try {
    if (!p.osm) { if (p.id[0] === "p") { const n = await F.nearest(p.at); if (mine()) s.place = { ...p, name: n.name, kind: n.kind, address: n.address }; } return; }
    const d = await P.details(p.osm, F.kept); if (!mine()) return;
    s.details = d.details; if (s.place && d.place?.address && !s.place.address) s.place.address = d.place.address;
    if (d.wikidata || d.wikipedia) { const st = await P.story(d.wikidata, d.wikipedia, F.kept); if (mine()) s.details = { ...s.details, ...st }; }
  } catch { if (mine()) s.details = null; } finally { if (mine()) s.detailsLoading = false; }
}
export function tapPoi(f: MapGeoJSONFeature, at: Pt) {
  if (s.view === "guide" || s.view === "steps") return;
  const q: any = f.properties, name = nameKeys().map(k => q[k]).find(Boolean), sub = q.subclass ?? q.class, layer = f.sourceLayer;
  if (!name) return tapMap();
  const key = layer === "place" ? "place" : layer === "mountain_peak" ? "natural" : q.class === "shop" ? "shop" : ["railway", "bus", "rail"].includes(q.class) ? "railway" : undefined;
  const osm = P.osmOfTile(f.id);
  open({ id: osm ?? `t${at.join()}`, osm, name, kind: layer === "mountain_peak" ? (q.class === "saddle" ? t("kind.saddle") : t("kind.peak")) : layer === "water_name" ? t("kind.water") : kindName(sub, q.class), key, value: sub, address: "", at }, layer === "place");
}
export function tapMap() { if (s.typing) { s.typing = false; return; } if (s.view === "place") back(); else if (s.view === "results" || s.view === "home") s.detent = "peek"; else if (s.view === "layers" || s.view === "saved") home(); }
export function hold(at: Pt) { if (s.view !== "guide") open(P.atPoint(at), false); }
export function back(): boolean {
  if (s.appointment) { s.appointment = null; return true; }
  if (s.view === "saved" && !window.dispatchEvent(new Event("imhof-places-back", {cancelable:true}))) return true;
  if (around.open !== null) { around.open = null; return true; }
  if (s.typing) { s.typing = false; return true; }
  if (s.view === "guide") { endGuide(); return true; }
  if (s.editing !== null) { s.editing = null; s.query = ""; s.found = []; return true; }
  const left = s.view; if (left === "home") { if (s.detent !== "peek") { s.detent = "peek"; return true; } return false; }
  if (left === "hike") { if (s.picked) { H.pick(null); return true; } H.leave(); }
  if (left === "place") { C.setPin(null); s.place = null; detailRun++; }
  if (left === "results") { C.setResults([], "", ""); s.query = ""; s.found = []; s.category = null; }
  if (left === "route") { rctl?.abort(); s.arrival = null; C.setRoutes([], 0); C.setEnds([]); s.routes = []; s.routeError = ""; }
  s.view = s.back.pop() ?? "home";
  while (s.view === left || s.view === "guide" || (s.view === "place" && !s.place) || (s.view === "results" && !s.found.length) || (s.view === "route" && left === "place" && !s.stops.length)) s.view = s.back.pop() ?? "home";
  if (s.view === "home") { s.detent = "peek"; s.back = []; s.query = ""; s.found = []; s.category = null; s.searchError = ""; } else if (s.view === "place" && s.place) { C.setPin(s.place.at); s.detent = "half"; } else s.detent = "half";
  return true;
}
export function shareplace(p: P.Place) { N.share(`${p.name}\n${p.address}\nhttps://www.openstreetmap.org/?mlat=${p.at[1].toFixed(6)}&mlon=${p.at[0].toFixed(6)}#map=17/${p.at[1].toFixed(5)}/${p.at[0].toFixed(5)}`); }
export function park() { const p = s.place ?? (s.fix ? P.atPoint(s.fix.at) : null); if (!p) return; s.parked = { ...$state_snapshot(p), name: t("quick.parked"), kind: t("parkedSince", { t: clock(Date.now()) }) }; keep("parked", s.parked); toast(t("parkedToast")); }

/* ---- routes ---- */
let rctl: AbortController | null = null;
export function routeTo(p: P.Place, mode?: Mode, arrival: number | null = null) {
  s.arrival = arrival;
  if (arrival) { s.when = null; s.arrive = false; }
  if (mode) s.mode = mode; N.startLocation();
  s.stops = [{ place: null, me: true }, { place: $state_snapshot(p) }]; C.setPin(null); C.setResults([], "", ""); go("route", "half"); plan();
}
const at = (i: number): Pt | null => (s.stops[i].me ? s.fix?.at ?? null : s.stops[i].place?.at ?? null);
export function setStop(i: number, p: P.Place | "me") { if (i === s.stops.length - 1) s.arrival = null; s.stops[i] = p === "me" ? { place: null, me: true } : { place: $state_snapshot(p) }; s.editing = null; s.query = ""; s.found = []; s.typing = false; s.view = "route"; s.detent = "half"; plan(); }
export function swap() { s.arrival = null; s.stops = [...s.stops].reverse(); plan(); }
export function addStop() { s.stops = [...s.stops.slice(0, -1), { place: null }, s.stops[s.stops.length - 1]]; s.editing = s.stops.length - 2; s.query = ""; s.found = []; }
export function dropStop(i: number) { s.stops = s.stops.filter((_, k) => k !== i); plan(); }
export function setMode(m: Mode) { s.mode = m; keep("mode", m); plan(); }
export async function plan() {
  rctl?.abort(); const c = (rctl = new AbortController()); s.routes = []; s.chosen = 0; s.routeError = ""; s.profile = null; s.ahead = s.day = null; C.setRoutes([], 0);
  const me = s.stops.some(x => x.me);
  C.setEnds(s.stops.flatMap((x, i) => { const p = at(i); return p && !x.me ? [{ at: p, label: i === s.stops.length - 1 ? "" : i === 0 ? "" : String(i), last: i === s.stops.length - 1 }] : []; }));
  if (me) {
    s.routing = true;
    const until = performance.now() + 12000;
    while (!routeOrigin(s.fix, Date.now()) && performance.now() < until && !c.signal.aborted && !s.denied)
      await new Promise(r => setTimeout(r, 250));
    if (c.signal.aborted) return;
    if (s.denied || !routeOrigin(s.fix, Date.now())) { s.routing = false; s.routeError = t("noStart"); return; }
  }
  const pts = s.stops.map((_, i) => at(i));
  if (pts.some(p => !p)) { s.routing = false; return; }
  s.routing = true;
  try {
    let r: Route[];
    if (s.mode === "transit") {
      const when = s.arrival ? new Date(s.arrival) : s.when ?? undefined;
      r = await transit(pts[0]!, pts[pts.length - 1]!, when, !!s.arrival || s.arrive, c.signal);
    } else { const x = await roads(pts as Pt[], s.mode, s.avoid, undefined, c.signal, s.server); r = x.routes; s.own = x.own; s.byMap = x.map; }
    if (c.signal.aborted) return; s.routes = r; s.routing = false;
    if (!r.length) { s.routeError = t("noConnection"); return; }
    const i = firstChoice(r, s.arrival, Date.now());
    choose(i); C.fit(r[i].line);
  } catch (e: any) { if (c.signal.aborted || e.name === "AbortError") return; s.routing = false; s.routeError = s.mode === "transit" && !navigator.onLine ? t("timetableOffline") : e.name === "TypeError" ? t(s.mode === "transit" ? "timetableDown" : "routeServerDown") : e.message; }
}
const ownPace = () => s.mode === "pedestrian" || s.mode === "bicycle";
export function choose(i: number) { s.chosen = i; C.setRoutes(s.routes, i); s.profile = null; s.ahead = s.day = null; const r = s.routes[i]; if (r) heights(r.line).then(h => { if (s.routes[s.chosen] === r) { s.profile = ownPace() ? h : graded(h); lookAhead(); } }).catch(() => { if (s.routes[s.chosen] === r) lookAhead(); }); }

/** What the forecast says for the way: asked at a dozen places, each for the hour you get there. */
let actl: AbortController | null = null;
export async function lookAhead() {
  actl?.abort(); s.day = null; const r = s.routes[s.chosen], p = s.profile && s.profile.length > 1 ? ($state_snapshot(s.profile) as [number, number][]) : null; if (!r) { s.ahead = null; return; }
  const c = (actl = new AbortController()), line = $state_snapshot(r.line) as Pt[], legs = r.legs && ($state_snapshot(r.legs) as typeof r.legs), flat: [number, number][] = p ?? [[0, 0], [r.length / 2, 0], [r.length, 0]];
  const times = legs ? timetable(flat, legs) : pace(flat, r.time, r.mode === "pedestrian", r.tempo), start = legs ? legs[0].start : s.arrival ? Math.max(Date.now(), s.arrival - times[times.length - 1] * 1000) : ((ownPace() && s.when) || new Date()).getTime();
  if (ownPace() && r.length > 0) lookUp(line, flat, times, start, !!p, c.signal);
  if (!s.weather || !p) { s.ahead = null; return; } s.ahead = "looking";
  try {
    const at = spots(line, p, times, start), got = ahead(at, await weatherAlong(at, c.signal));
    if (!c.signal.aborted) s.ahead = got;
  } catch { if (!c.signal.aborted) s.ahead = "none"; }
}
/** The daylight on the way, known at once and without a net; then again with the mountains that stand in the sun. */
async function lookUp(line: Pt[], p: [number, number][], times: number[], start: number, land: boolean, signal: AbortSignal) {
  const len = lengths(line), way = p.map(([m, e], i) => ({ at: pointAt(line, len, m).at, e, t: start + times[i] * 1000 })); s.day = daylight(way); if (!land) return;
  const lon = way.map(x => x.at[0]), lat = way.map(x => x.at[1]), mid: Pt = [(Math.min(...lon) + Math.max(...lon)) / 2, (Math.min(...lat) + Math.max(...lat)) / 2], far = Math.max(...way.map(x => dist(mid, x.at))); if (far > 40000) return;
  const ground = await landFar(mid, far + 20000).catch(() => null); if (ground && !signal.aborted) s.day = daylight(way, ground);
}
export function leave(d: Date | null) { s.when = d; s.arrive = false; lookAhead(); }
/** How long the climb really takes, where the router reckons much shorter. */
export function aheadNote(): string { const a = s.ahead, r = s.routes[s.chosen]; if (!Array.isArray(a) || !r) return ""; const all = (a[a.length - 1].at - a[0].at) / 1000; return (all > r.time * 1.15 ? t("aheadPace", { t: minutes(Math.round(all / 300) * 300) }) + " " : "") + t("aheadNote"); }
/** The weather on the way in one or two sentences. */
export function aheadText(): string {
  const a = s.ahead; if (a === "looking") return t("weatherLooking"); if (a === "none") return t("weatherNoAhead"); if (!a || !s.profile) return "";
  const g = gist(a, s.profile), near = (m: number) => height(Math.round(m / 50) * 50), out = [g.whole ? t("cloudWhole") : g.inside ? t("cloudInside", { h: near(g.inside.h), a: clock(g.inside.from), b: clock(g.inside.to) }) : g.over !== null ? t("cloudOver", { h: near(g.over) }) : g.under !== null ? t("cloudUnder", { h: near(g.under) }) : t("cloudNone")];
  if (g.wet) out.push(t(g.wet.snow ? "snowFrom" : "rainFrom", { t: clock(g.wet.at) })); return out.join(" ");
}

/* ---- guiding ---- */
/** A new way round for somebody with a tempo of their own takes as long for each metre as the planned one did. */
const ownTempo = (n: Route, r: Route): Route => { const k = r.time / r.length * n.length / (n.time || 1); return { ...n, time: n.time * k, steps: n.steps.map(x => ({ ...x, time: x.time * k })), tempo: r.tempo, hard: r.hard }; };
let guide: Guide | null = null, detour: Detour<Route[]> | null = null, targets: Pt[] = [], simTimer: any, lastNote = 0;
export function startGuide(sim = false) {
  const r = $state_snapshot(s.routes[s.chosen]) as Route; if (!r || r.mode === "transit") { go("steps", "full"); return; }
  guide = new Guide(r); targets = s.stops.slice(1).map((_, i) => at(i + 1) ?? r.line[r.line.length - 1]); s.detour = "none"; s.progress = null;
  detour = new Detour<Route[]>(() => { targets = remaining(guide!.route, targets, s.progress?.along ?? 0); return roads([s.fix!.at, ...targets], r.mode as Exclude<Mode, "transit">, r.hard ? { hard: r.hard } : s.avoid, s.fix!.heading ?? undefined, undefined, s.server, 0).then(x => (r.hard ? x.routes.map(n => ownTempo(n, r)) : x.routes)); },
    n => { guide = new Guide(n[0]); s.routes = n; s.chosen = 0; C.setRoutes(n, 0); if (!s.muted) N.speak(["reroute"]); }); s.sim = sim; s.follow = "guide"; go("guide"); C.setEnds([{ at: r.line[r.line.length - 1], label: "", last: true }]); C.guideMode(true);
  N.startLocation(); N.startGuide(t("toDest", { name: s.stops[s.stops.length - 1].place?.name ?? t("destination") }));
  // Preview frames must never become the next appointment's real starting point.
  if (sim) { let m = 0; const total = r.len[r.len.length - 1], v = r.mode === "auto" ? 14 : r.mode === "bicycle" ? 6 : 2.2; clearInterval(simTimer); simTimer = setInterval(() => { m = Math.min(total, m + v); const p = pointAt(r.line, r.len, m); guideStep({ at: p.at, acc: 5, speed: v, heading: p.bearing, time: Date.now() }); }, 1000); }
  else if (s.fix && routeOrigin(s.fix, Date.now())) onFix(s.fix);
}
async function guideStep(f: Fix) {
  const g = guide!, p = g.update(f); s.progress = p;
  C.setPosition(p.at, f.acc, p.bearing, true); if (!p.stray) C.setDone(g.route, p.along, p.at);
  if (s.follow === "guide") C.followGuide(p.at, p.bearing, f.speed, p.toNext, g.route.mode === "pedestrian");
  if (!s.muted && p.say.length) N.speak(p.say);
  if (p.next && Date.now() - lastNote > 3000) { lastNote = Date.now(); N.updateGuide(`${meters(p.toNext)}: ${p.next.text}`); }
  if (p.arrived) { clearInterval(simTimer); N.updateGuide(t("arrived")); return; }
  if (s.sim) return;
  const d = detour!, was = s.detour, going = d.update(p.off, Date.now()); s.detour = d.state;
  if (was !== "none" && !p.off && !s.muted) N.speak(["back"]);
  await going; if (detour === d) s.detour = d.state;
}
export function endGuide() {
  void detour?.update(false, Date.now());
  clearInterval(simTimer); guide = null; detour = null; s.detour = "none"; s.progress = null; N.stopGuide(); C.guideMode(false); s.follow = "off"; s.sim = false; N.hush();
  const hike = !!s.picked && s.routes[s.chosen]?.hard !== undefined; s.view = hike ? "hike" : "route"; s.back = s.back.filter(v => v !== "guide" && v !== (hike ? "hike" : "route")); s.detent = "half";
  const r = s.routes[s.chosen]; if (r && !hike) { C.setRoutes(s.routes, s.chosen); C.fit(r.line); } if (s.fix) C.setPosition(s.fix.at, s.fix.acc, null, false);
}
export const eta = (sec: number) => clock(Date.now() + sec * 1000);

/* ---- links from other apps ---- */
let linkRun = 0;
export async function openLink(uri: string) {
  const l = parseLink(uri); if (!l) { if (uri) toast(t("noLinkUnderstood")); return; }
  // Late address lookups from a previous intent must not replace the new
  // destination or trigger a route behind the confirmation dialog.
  const run = ++linkRun;
  clearTimeout(timer); ctl?.abort(); s.searching = false;
  if (s.routing) { rctl?.abort(); s.routing = false; }
  s.appointment = l.appointment ?? null;
  if (l.appointment) return; // confirm before searching, starting GPS or ending guidance
  if (s.view === "guide") endGuide();
  if (l.toAt) {
    const p = await F.nearest(l.toAt);
    if (run === linkRun) routeTo(p, l.mode ?? "auto");
    return;
  }
  if (l.to) {
    const r = await find(l.to);
    if (run !== linkRun) return;
    if (r[0]) routeTo(r[0], l.mode ?? "auto");
    else toast(t("nothingFoundToast", { q: l.to }));
    return;
  }
  if (l.at) {
    const label = l.query?.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,512);
    const p = label ? namedPin(P.atPoint(l.at), label) : await F.nearest(l.at);
    if (run !== linkRun) return;
    C.map.jumpTo({ center: l.at, zoom: l.zoom ?? 16 });
    return open(p, false, !!label);
  }
  if (l.query) {
    s.query = l.query;
    const r = await find(l.query);
    if (run !== linkRun) return;
    if (r.length === 1 || (r[0] && r[0].name.toLowerCase() === l.query.toLowerCase())) open(r[0]);
    else if (r.length) showResults(r, "marker", C.pal().ui.accent);
    else toast(t("nothingFoundToast", { q: l.query }));
  }
}
export const away = (p: P.Place): string => (s.fix ? meters(dist(s.fix.at, p.at)) : "");
export { minutes, meters, clock };

/* ---- snow ---- */
export const height = (m: number) => `${m.toLocaleString(lang() === "de" ? "de-DE" : "en-US")} m`;
export const toggleSnow = () => { s.snow = !s.snow; keep("snow", s.snow); };
export const snowShort = () => { const x = s.snowSeen; return x === "looking" ? "…" : !x ? "?" : x.line === Infinity ? t("snowNoneShort") : x.line === -Infinity ? t("snowValley") : height(x.line); };
export function snowText(): string {
  const x = s.snowSeen; if (x === "looking") return t("snowLooking"); if (s.zoom < 8) return t("snowCloser"); if (!x) return t("snowCloudy");
  const when = x.days < 1 ? t("seenToday") : x.days < 2 ? t("seenYesterday") : t("seenDays", { n: x.days });
  return x.line === Infinity ? t("snowNone", { when }) : x.line === -Infinity ? t("snowAll", { when }) : t("snowAbout", { h: height(x.line), when });
}

/* ---- weather ---- */
export const toggleWeather = () => { s.weather = !s.weather; keep("weather", s.weather); lookAhead(); };
export const hourText = (ms: number) => (new Date(ms).toDateString() === new Date().toDateString() ? "" : new Date(ms).toLocaleDateString(lang() === "de" ? "de-DE" : "en-US", { weekday: "short" }) + " ") + clock(ms);
export const weatherShort = () => { const w = s.sky; return w ? `${w.hour === null ? "" : hourText(w.hour) + " "}${w.temp}° ${t("sky." + w.sky)}` : "…"; };
export function weatherText(): string {
  const w = s.sky; if (s.zoom < 8) return t("snowCloser"); if (!w) return t("weatherNone");
  const low = w.decks[w.decks.length >> 1]?.[0];
  return [`${w.hour === null ? "" : hourText(w.hour) + ": "}${t("sky." + w.sky)}, ${w.temp}°`, low ? t("cloudsAt", { h: height(Math.round(low.base / 50) * 50) }) : "", t("windAt", { n: w.wind }), w.wet > 0 ? t("snowsAbove", { h: height(w.melt) }) : ""].filter(Boolean).join(", ");
}
