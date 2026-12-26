import { t as say } from "../../shared/i18n";
import type { Place, Details } from "../../shared/places";
import type { Avoid, Departure, Mode, Route } from "../../shared/routes";
import type { Fix, Progress } from "../../shared/nav";
import type { Light } from "../../shared/sun";
import type { Base } from "../map/style";
import type { RegionInfo } from "./routing";
import type { Area } from "../map/tiles-math";
import type { Snow } from "../../shared/snow";
import type { Field } from "../map/weather";
import type { Ahead } from "../../shared/ahead";
import type { Daylight } from "../../shared/daylight";
import type { Appointment } from "../../shared/links";
import type { Hike, Wish } from "../../shared/hike";

export type View = "home" | "results" | "place" | "route" | "steps" | "guide" | "layers" | "saved" | "areas" | "about" | "moon" | "hike";
export type Stop = { place: Place | null; me?: boolean };
export const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem("imhof." + k); return v === null ? d : JSON.parse(v); } catch { return d; } };
export const keep = (k: string, v: unknown) => localStorage.setItem("imhof." + k, JSON.stringify(v));

export const s = $state({
  appointment: null as Appointment | null, arrival: null as number | null, sharedPin: false,
  view: "home" as View, back: [] as View[], detent: "peek" as "peek" | "half" | "full",
  query: "", typing: false, searching: false, found: [] as Place[], searchError: "", category: null as string | null, dirty: false,
  place: null as Place | null, details: null as Details | null, departures: null as { stop: string; list: Departure[] } | null, detailsLoading: false,
  stops: [] as Stop[], editing: null as number | null, mode: load<Mode>("mode", "bicycle"), avoid: load<Avoid>("avoid", {}), routes: [] as Route[], chosen: 0, routing: false, routeError: "", profile: null as [number, number][] | null, ahead: null as Ahead[] | null | "looking" | "none", day: null as Daylight | null, when: null as Date | null, arrive: false,
  fix: null as Fix | null, denied: false, follow: "off" as "off" | "place" | "guide", heading: null as number | null,
  progress: null as Progress | null, muted: load("muted", false), detour: "none" as "none" | "asking" | "failed", sim: false,
  base: load<Base>("base", "karte"), relief3d: load("relief3d", true), transit: load("transit", false), snow: load("snow", true), snowSeen: null as Snow | null | "looking", weather: load("weather", true), sky: null as Field | null, lightChoice: load<Light | "auto">("light", "auto"), light: "mittag" as Light, minute: null as number | null,
  bearing: 0, pitch: 0, zoom: 4, lat: 0, saved: load<Place[]>("saved", []), home: load<Place | null>("home", null), work: load<Place | null>("work", null), parked: load<Place | null>("parked", null), recent: load<Place[]>("recent", []),
  hikeWish: load<Wish>("hikeWish", { hours: 4, level: 1, drive: 60 }), hikes: load<Hike[]>("hikes", []), picked: null as Hike | null, hiking: "", hikeError: "", hikeNote: "", hikeWhen: null as number | null, hikeFor: load<number | null>("hikeFor", null),
  region: null as RegionInfo | null, server: load("server", true), own: false, byMap: false, taking: null as null | { done: number; all: number }, toast: "", online: navigator.onLine, area: null as null | { done: number; all: number }, areas: [] as Area[], wide: false,
});
export function go(v: View, detent?: typeof s.detent) { if (v !== s.view) { s.back.push(s.view); if (s.back.length > 20) s.back.shift(); } s.view = v; if (detent) s.detent = detent; }
export function home() { s.view = "home"; s.back = []; s.detent = "peek"; }
let t: any; export function toast(text: string) { s.toast = text; clearTimeout(t); t = setTimeout(() => (s.toast = ""), 3200); }
export const isSaved = (p: Place) => s.saved.some(x => x.id === p.id);
export function toggleSaved(p: Place) { s.saved = isSaved(p) ? s.saved.filter(x => x.id !== p.id) : [$state.snapshot(p) as Place, ...s.saved]; keep("saved", s.saved); toast(isSaved(p) ? say("saved") : say("unsaved")); }
export function remember(p: Place) { s.recent = [p, ...s.recent.filter(x => x.id !== p.id)].slice(0, 12); keep("recent", s.recent); }
