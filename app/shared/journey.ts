import type { Route } from "./routes";
import type { Pt } from "./geo";
import type { Fix } from "./nav";
import { SRC } from "./sources";

/** A last-known position can help orient the map, even when it is too old for a route. */
export function routeOrigin(fix: Pick<Fix,"time"|"at"> | null, now: number): Pt | null {
  if (!fix) return null;
  const age = now - fix.time;
  return age >= -5000 && age <= 30000 ? fix.at : null;
}

const berlin = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Berlin", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23",
});
const regional = (p?:Pt) => p && p[0] >= 10.33 && p[0] <= 13 && p[1] >= 47.58 && p[1] <= 48.62;
const station = (name:string) => name && !!name.trim() && Array.from(name).length <= 80 && !/[\u0000-\u001f]/.test(name);

/** The public board accepts today's planned departure in Berlin. Never include door addresses. */
export function anzeiger(r:Route, now:number) {
  const rides = r.legs?.filter(l => /^(?:REGIONAL(?:_FAST)?_RAIL|RAIL|BUS|TRAM|SUBURBAN|SUBWAY|METRO|COACH|LONG_DISTANCE|HIGHSPEED_RAIL|NIGHT_RAIL)$/.test(l.mode));
  if (r.mode !== "transit" || !rides?.length) return null;
  const first = rides[0], last = rides[rides.length - 1];
  if (!regional(first.shape[0]) || !regional(last.shape.at(-1)) ||
      !station(first.from) || !station(last.to) || first.from === last.to ||
      !Number.isFinite(first.plannedStart)) return null;
  const [day, at] = berlin.format(first.plannedStart).split(" ");
  if (day !== berlin.format(now).split(" ")[0] || !/^\d\d:\d\d$/.test(at)) return null;
  const url = new URL(SRC.anzeiger);
  url.search = new URLSearchParams({von:first.from,nach:last.to,ab:at}).toString();
  url.hash = "verbindung";
  return { href:url.href, from:first.from, to:last.to, at };
}

type Advice = { kind:"leave"; at:number } | { kind:"cancelled"|"late"|"passed" };

/** Leave from the first step, including the walk to the stop. No invented traffic buffer. */
export function leaveFor(r:Route, arrival:number, now:number): Advice | null {
  if (!Number.isFinite(arrival) || !Number.isFinite(now)) return null;
  if (r.mode === "transit") {
    if (r.legs?.some(l => l.cancelled)) return {kind:"cancelled"};
    if (!r.start || !r.end || !Number.isFinite(r.start) || !Number.isFinite(r.end) || r.end < r.start) return null;
    if (r.start < now) return {kind:"passed"};
    if (r.end > arrival) return {kind:"late"};
    return {kind:"leave", at:r.start};
  }
  if (!Number.isFinite(r.time) || r.time <= 0) return null;
  const at = arrival - r.time * 1000;
  return at < now ? {kind:"late"} : {kind:"leave", at:Math.floor(at / 60000) * 60000};
}

export function firstChoice(routes: Route[], arrival: number | null, now: number) {
  let index = 0, latest = 0;
  if (arrival) routes.forEach((r, i) => {
    if (r.mode !== "transit") return;
    const advice = leaveFor(r, arrival, now);
    if (advice?.kind === "leave" && advice.at > latest) { index = i; latest = advice.at; }
  });
  return index;
}
