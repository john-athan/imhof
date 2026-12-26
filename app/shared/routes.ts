import { SRC } from "./sources";
import { decode, lengths, type Pt } from "./geo";
import { lang, t } from "./i18n";

export type Mode = "auto" | "bicycle" | "pedestrian" | "transit";
export type Step = { type: number; text: string; voice?: string; alert?: string; after?: string; at: number; length: number; time: number; streets?: string[]; exit?: number; ramp?: string };
export type Leg = { mode: string; from: string; to: string; fromId?: string; toId?: string; start: number; end: number; plannedStart: number; plannedEnd: number; live: boolean; cancelled: boolean; line?: string; color?: string; textColor?: string; headsign?: string; track?: string; toTrack?: string; stops: { name: string; at: number }[]; shape: Pt[]; distance: number };
export type Route = { mode: Mode; time: number; length: number; line: Pt[]; len: number[]; steps: Step[]; ferry: boolean; toll: boolean; motorway: boolean; legs?: Leg[]; start?: number; end?: number; transfers?: number; via?: string; ends?: number[]; tempo?: Tempo; hard?: number };
/** How somebody walks: km an hour on the flat, metres of height an hour up and down. */
export type Tempo = { flat: number; up: number; down: number };
export type Avoid = { motorway?: boolean; toll?: boolean; ferry?: boolean; /** the hardest trail that may be used, 1 to 6 */ hard?: number };
type F = typeof fetch;

export function fromValhalla(trip: any, mode: Mode): Route {
  const line: Pt[] = [], steps: Step[] = [], last: number[] = [];
  for (const leg of trip.legs) {
    const off = line.length ? line.length - 1 : 0, pts = decode(leg.shape, 6);
    line.push(...(line.length ? pts.slice(1) : pts));
    last.push(line.length - 1);
    for (const m of leg.maneuvers) steps.push({ type: m.type, text: m.instruction.replace(/\.$/, ""), voice: m.verbal_pre_transition_instruction, alert: m.verbal_transition_alert_instruction, after: m.verbal_post_transition_instruction, at: m.begin_shape_index + off, length: m.length * 1000, time: m.time, streets: m.street_names, exit: m.roundabout_exit_count, ramp: m.sign?.exit_toward_elements?.map((x: any) => x.text).join(", ") });
  }
  // a destination in the middle (a stop on the way) is not the end
  const len = lengths(line), s = trip.summary;
  const named = new Map<string, number>(); for (const st of steps) for (const n of st.streets ?? []) named.set(n, (named.get(n) ?? 0) + st.length);
  const via = [...named].sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]).join(", ");
  return { mode, time: s.time, length: s.length * 1000, line, len, steps, ferry: !!s.has_ferry, toll: !!s.has_toll, motorway: !!s.has_highway, via, ends: last.map(i => len[i]) };
}
/** Why the server gave no route, in words that say what to do about it. */
export function refusal(j: any, mode: Mode): string {
  if (j?.error_code === 154) { const km = Math.round(Number(/(\d+) meters/.exec(j.error ?? "")?.[1] ?? 0) / 1000), what = t(mode === "bicycle" ? "limitBicycle" : mode === "pedestrian" ? "limitFoot" : "limitCar"); return km ? t("serverLimit", { what, km }) : t("serverLimitUnknown", { what }); }
  return j?.error_code === 442 || j?.error_code === 171 ? t("noWay") : t("routeServerDown");
}
export async function drive(points: Pt[], mode: Exclude<Mode, "transit">, avoid: Avoid = {}, heading?: number, signal?: AbortSignal, f: F = fetch): Promise<Route[]> {
  const co = mode === "auto" ? { auto: { use_highways: avoid.motorway ? 0 : 1, use_tolls: avoid.toll ? 0 : .5, use_ferry: avoid.ferry ? 0 : .5 } } : mode === "bicycle" ? { bicycle: { bicycle_type: "Hybrid", use_roads: .25, use_hills: .4, use_ferry: avoid.ferry ? 0 : .5 } } : { pedestrian: { use_ferry: avoid.ferry ? 0 : .5, max_hiking_difficulty: avoid.hard ?? 4 } };
  const body = { locations: points.map((p, i) => ({ lat: +p[1].toFixed(6), lon: +p[0].toFixed(6), type: "break", ...(i === 0 && heading !== undefined ? { heading: Math.round(heading), heading_tolerance: 60 } : {}) })), costing: mode, costing_options: co, alternates: points.length === 2 ? 2 : 0, language: lang() === "de" ? "de-DE" : "en-US", units: "kilometers" };
  const r = await f(SRC.valhalla + "/route", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.trip) throw new Error(refusal(j, mode));
  return [j.trip, ...(j.alternates ?? []).map((a: any) => a.trip)].map(t => fromValhalla(t, mode));
}
export function climb(h: [number, number][]): { up: number; down: number } {
  let up = 0, down = 0, ref = h[0]?.[1] ?? 0; // a 4 m threshold keeps the noise of the data out of the sum
  for (const [, e] of h) { if (e - ref > 4) { up += e - ref; ref = e; } else if (ref - e > 4) { down += ref - e; ref = e; } }
  return { up: Math.round(up), down: Math.round(down) };
}

const MODES: Record<string, string> = { WALK: "WALK", SUBURBAN: "SUBURBAN", SUBWAY: "SUBWAY", METRO: "SUBWAY", TRAM: "TRAM", BUS: "BUS", COACH: "COACH", REGIONAL_RAIL: "REGIONAL", REGIONAL_FAST_RAIL: "REGIONAL", LONG_DISTANCE: "LONG", HIGHSPEED_RAIL: "LONG", NIGHT_RAIL: "NIGHT", RAIL: "RAIL", FERRY: "FERRY", FUNICULAR: "FUNICULAR", AERIAL_LIFT: "AERIAL", CABLE_CAR: "AERIAL", AIRPLANE: "AIRPLANE" };
export const modeName = (m: string) => t("tm." + (MODES[m] ?? "other"));
export const modeColor = (m: string): string => ({ SUBURBAN: "#2f7d46", SUBWAY: "#1f5fa8", METRO: "#1f5fa8", TRAM: "#c23b32", BUS: "#1f6b74", COACH: "#1f6b74", FERRY: "#2a6c9c" } as Record<string, string>)[m] ?? "#5b5f6b";
const T = (s?: string) => (s ? new Date(s).getTime() : 0);
export function fromItinerary(i: any): Route {
  const legs: Leg[] = i.legs.map((l: any): Leg => ({
    mode: l.mode, from: l.from.name === "START" ? t("tmStart") : l.from.name, to: l.to.name === "END" ? t("destination") : l.to.name, fromId: l.from.stopId, toId: l.to.stopId, start: T(l.startTime), end: T(l.endTime), plannedStart: T(l.scheduledStartTime ?? l.startTime), plannedEnd: T(l.scheduledEndTime ?? l.endTime), live: !!l.realTime,
    cancelled: !!(l.cancelled || l.from.cancelled || l.to.cancelled),
    line: l.displayName ?? l.routeShortName, color: l.routeColor ? "#" + l.routeColor : undefined, textColor: l.routeTextColor ? "#" + l.routeTextColor : undefined, headsign: l.headsign, track: l.from.track, toTrack: l.to.track,
    stops: (l.intermediateStops ?? []).map((s: any) => ({ name: s.name, at: T(s.arrival ?? s.departure) })), shape: l.legGeometry?.points ? decode(l.legGeometry.points, l.legGeometry.precision ?? 7) : [[l.from.lon, l.from.lat], [l.to.lon, l.to.lat]], distance: l.distance ?? 0 }));
  const line = legs.flatMap(l => l.shape);
  return { mode: "transit", time: i.duration, length: 0, line, len: [], steps: [], ferry: false, toll: false, motorway: false, legs, start: T(i.startTime), end: T(i.endTime), transfers: i.transfers };
}
export async function transit(a: Pt, b: Pt, when?: Date, arrive = false, signal?: AbortSignal, f: F = fetch): Promise<Route[]> {
  const u = new URL(SRC.transit + "/v5/plan"); u.searchParams.set("fromPlace", `${a[1]},${a[0]}`); u.searchParams.set("toPlace", `${b[1]},${b[0]}`); u.searchParams.set("numItineraries", "6"); u.searchParams.set("maxPreTransitTime", "1500"); u.searchParams.set("maxPostTransitTime", "1500");
  if (when) u.searchParams.set("time", when.toISOString()); if (arrive) u.searchParams.set("arriveBy", "true");
  const r = await f(u, { signal }); if (!r.ok) throw new Error(t("timetableDown"));
  const j = await r.json();
  return (j.itineraries as any[]).map(fromItinerary);
}
export type Departure = { line: string; mode: string; color?: string; textColor?: string; to: string; at: number; planned: number; live: boolean; cancelled: boolean; track?: string };
export async function departures(at: Pt, name: string | undefined, signal?: AbortSignal, f: F = fetch): Promise<{ stop: string; list: Departure[] } | null> {
  const d = .0035, r = await f(`${SRC.transit}/v1/map/stops?min=${at[1] - d},${at[0] - d * 1.5}&max=${at[1] + d},${at[0] + d * 1.5}`, { signal }); if (!r.ok) return null;
  const stops = (await r.json()) as any[]; if (!stops.length) return null;
  const score = (s: any) => Math.hypot((s.lon - at[0]) * .67, s.lat - at[1]) * 111195 - (name && (s.name.includes(name) || name.includes(s.name)) ? 250 : 0);
  const best = stops.sort((x, y) => score(x) - score(y))[0];
  if (score(best) > 180) return null;
  const q = await f(`${SRC.transit}/v5/stoptimes?stopId=${encodeURIComponent(best.parentId ?? best.stopId)}&n=14&radius=120`, { signal }); if (!q.ok) return null;
  const list = ((await q.json()).stopTimes as any[]).map((s): Departure => ({ line: s.displayName ?? s.routeShortName ?? "", mode: s.mode, color: s.routeColor ? "#" + s.routeColor : undefined, textColor: s.routeTextColor ? "#" + s.routeTextColor : undefined, to: s.headsign, at: T(s.place.departure ?? s.place.arrival), planned: T(s.place.scheduledDeparture ?? s.place.scheduledArrival), live: !!s.realTime, cancelled: !!(s.cancelled || s.tripCancelled || s.place.cancelled), track: s.place.track }));
  return { stop: best.name, list };
}
