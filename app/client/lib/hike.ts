// Finds hikes: which hills are in reach, what stands on them, where the car can stay, and then the real ways, one after the
// other. The route server allows one question a second, so the first hike shows after a few seconds and the rest follow.
import { s, keep, load } from "./state.svelte";
import * as A from "./actions"; import * as C from "../map/controller"; import * as N from "./native";
import * as H from "../../shared/hike";
import { atPoint, category, type Place } from "../../shared/places";
import { climb, type Route } from "../../shared/routes";
import { pace, type Profile } from "../../shared/ahead";
import { dist, type Pt } from "../../shared/geo";
import { routeOrigin } from "../../shared/journey";
import { heights, landFar } from "../map/heights";
import { weatherAtGoals } from "../map/weather";
import { getRegion, roads } from "./routing";
import { t } from "../../shared/i18n";

const WANT = 5, TRIES = 8;
let ctl: AbortController | null = null, last = 0, searched: Pt[] = [], shown = new Set<string>(), asked = "";
const turn = async (signal: AbortSignal) => { const wait = last + 1050 - performance.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait)); signal.throwIfAborted(); last = performance.now(); };
const plain = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
export const stop = () => { ctl?.abort(); s.hiking = ""; };

async function position(signal: AbortSignal): Promise<Pt | null> {
  N.startLocation(); const until = performance.now() + 12000;
  while (!routeOrigin(s.fix, Date.now()) && performance.now() < until && !s.denied) { await new Promise(r => setTimeout(r, 250)); signal.throwIfAborted(); }
  return !s.denied && routeOrigin(s.fix, Date.now()) ? plain(s.fix!.at) : null;
}
/** What Photon knows around a point, asked every second and a half at most: it shuts out whoever asks in a hurry, the ordinary search included. */
const known = new Map<string, Place[]>(); let asking = 0;
async function around(tags: string[], at: Pt, km: number, signal: AbortSignal): Promise<Place[] | null> {
  const k = `${tags[0]} ${at.map(x => x.toFixed(3))} ${km.toFixed(1)}`, had = known.get(k); if (had) return had;
  const wait = asking + 1500 - performance.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait)); signal.throwIfAborted(); asking = performance.now();
  try { const l = await category(tags, at, km, signal); known.set(k, l); if (known.size > 40) known.delete(known.keys().next().value!); return l; } catch { signal.throwIfAborted(); return null; }
}
/** Seconds by car to each place. Without the server the phone reckons a few of them itself, if it has the region. */
async function byCar(from: Pt, to: Pt[], signal: AbortSignal): Promise<({ time: number; length: number } | null)[]> {
  if (s.server) try { await turn(signal); return await H.driveTimes(from, to, signal); } catch { signal.throwIfAborted(); }
  const out: ({ time: number; length: number } | null)[] = []; let own = true, why: any = null;
  for (const [i, p] of to.entries()) { if (!own || i > 11) { out.push(null); continue; } try { const r = await roads([from, p], "auto", {}, undefined, signal, false, 0); out.push(r.routes[0]); } catch (e: any) { signal.throwIfAborted(); out.push(null); why = e; if (!e.noWay && !i) own = false; } }
  if (!own) throw why; return out; // neither the server nor the phone can reckon a drive
}
export async function find(more = false, again = false) {
  ctl?.abort(); const c = (ctl = new AbortController()), sig = c.signal, w = plain(s.hikeWish), v = H.LEVELS[w.level], key = JSON.stringify(w);
  if (!more || key !== asked) { searched = []; shown = new Set(); } asked = key;
  s.hikes = []; s.picked = null; s.hikeError = ""; draw(false); s.hiking = t("hike.where"); const say = (k: string) => { if (!sig.aborted) s.hiking = t(k); };
  try {
    const from = await position(sig); if (!from) { s.hiking = ""; s.hikeError = t("hike.noStart"); return; }
    if (!s.server && !(await getRegion())) throw new Error(t("routeServerOff"));
    const setOut = leaving(from).getTime(); s.hikeFor = setOut; const far = w.drive ? H.reach(w.drive) : w.hours * v.flat / 2.6 * 1000; say("hike.land");
    const [ring, ground] = await Promise.all([w.drive && s.server ? turn(sig).then(() => H.drivable(from, Math.min(60, w.drive), sig)).catch(() => null) : null, landFar(from, far + 4000)]); sig.throwIfAborted();
    const mids = w.drive ? H.areas(from, w, ground, p => !ring || H.inside(ring, H.toward(from, p, Math.min(1, 60 / w.drive * 1.06))), 3, searched) : [from]; searched.push(...mids);
    if (!mids.length) { s.hiking = ""; s.hikeError = t(more ? "hike.noMore" : "hike.none"); return; }

    // what stands there, and which of it a trail of the right kind leads to
    say("hike.goals"); const km = w.drive ? 9 : Math.min(12, far / 1000); let answered = 0; type Area = { land: (p: Pt) => number | null; goals: { p: Place; w: number }[]; parks: Place[] };
    const lands = mids.map(at => landFar(at, km * 1000 + 1500)); let areas: Area[] = [];
    for (const [i, at] of mids.entries()) {
      const a = await around(H.GOALS, at, km, sig), b = w.drive && a?.length ? await around(["amenity:parking"], at, km, sig) : [], land = await lands[i]; if (a) answered++;
      const goals = (a ?? []).filter(p => p.name !== p.kind && !shown.has(p.name)).map(p => ({ p, w: H.worth(p, land) })).sort((x, y) => y.w - x.w).slice(0, 30);
      areas.push({ land, goals, parks: (b ?? []).filter(p => H.parkable(p) > 0).sort((x, y) => H.parkable(y) - H.parkable(x)).slice(0, 30) });
    }
    sig.throwIfAborted(); if (!answered) throw new Error(t("searchDown"));
    if (s.server) try {
      const all = areas.flatMap(a => a.goals); if (all.length) { await turn(sig); const d = await H.trailNear(all.map(g => g.p.at), v.sac, sig), ok = new Set(all.filter((g, i) => d[i] < (g.p.value === "peak" ? 60 : 100)).map(g => g.p.id)); areas.forEach(a => (a.goals = a.goals.filter(g => ok.has(g.p.id)))); }
    } catch { sig.throwIfAborted(); }
    areas = areas.filter(a => a.goals.length);

    // the drive, asked once for all car parks
    const cars = new Map<string, { time: number; length: number }>();
    if (w.drive && areas.length) {
      say("hike.drive"); const ask = areas.flatMap(a => a.parks).slice(0, 95), got = ask.length ? await byCar(from, ask.map(p => p.at), sig) : []; ask.forEach((p, i) => { const x = got[i]; if (x && x.time <= w.drive * 60 * 1.03) cars.set(p.id, x); });
      if (ask.length && !cars.size && !again) return find(true, true); // all of it too far: the next areas
      areas.forEach(a => (a.parks = a.parks.filter(p => cars.has(p.id))));
    }
    // real distances on the trails, one question for each area
    say("hike.ways"); let list: H.Plan[] = []; const worthy = areas.flatMap(a => a.goals), landOf = new Map<string, Area["land"]>();
    for (const a of areas) {
      a.goals.forEach(g => landOf.set(g.p.id, a.land)); let goals = a.goals, parks = a.parks, found = 0;
      for (let n = 0; n < (w.drive ? 2 : 3) && goals.length; n++) { // asked again with the next goals and car parks where little came of the first ten
        const c = H.shortlist(w.drive ? parks.map(p => ({ place: p, at: p.at })) : [{ place: null, at: from }], goals, w, a.land); if (!c.starts.length || !c.goals.length) break;
        let ways = H.crow; if (s.server) try { await turn(sig); ways = await H.trails([...c.starts.map(x => x.at), ...c.goals.map(x => x.p.at)], v.sac, sig); } catch { sig.throwIfAborted(); }
        const got = H.plans(c.starts, c.goals, w, a.land, ways); list.push(...got); found += H.different(got, 3).length; if (found > 2) break;
        goals = goals.filter(g => !c.goals.includes(g)); parks = parks.filter(p => !c.starts.some(x => x.place === p));
      }
    }
    list.sort((a, b) => b.s - a.s); const high = (p: Place) => landOf.get(p.id)?.(p.at) ?? 0;
    // what lies and falls up there, for the plans that are still in the running
    const start = setOut + w.drive * 60000, air = new Map<string, H.Air>(), top = (p: H.Plan) => p.goals.reduce((a, b) => (high(b) > high(a) ? b : a));
    if (list.length) try {
      const ask: Place[] = []; for (const p of H.different(list, 12, shown)) if (!ask.includes(top(p))) ask.push(top(p));
      const got = await weatherAtGoals(ask.map(p => ({ at: p.at, e: high(p) })), start, start + w.hours * 3600000, sig); ask.forEach((p, i) => air.set(p.id, got[i]));
      list = list.map(p => { const a = air.get(top(p).id); return a ? { ...p, s: p.s - H.spoil(a, w.level) / 30 } : { ...p, s: p.s - .6 }; }).sort((a, b) => b.s - a.s);
    } catch { sig.throwIfAborted(); }

    let tries = 0, down = 0, failed: any = null; const avoid = { hard: v.sac };
    for (const p of H.different(list, TRIES * 2, shown)) {
      if (tries >= TRIES || s.hikes.length >= WANT || down > 1) break; tries++;
      try {
        let route: Route, loop: number; const ways = async (pts: Pt[]) => { if (s.server) await turn(sig); return (await roads(pts, "pedestrian", avoid, undefined, sig, s.server)).routes; };
        if (p.goals.length > 1) { route = (await ways([p.start, ...p.goals.map(g => g.at), p.start]))[0]; loop = H.once(route); }
        else { const there = await ways([p.start, p.goals[0].at]), back = await ways([p.goals[0].at, p.start]); ({ route, loop } = H.round(there, back)); }
        // a goal the trails do not reach: the way ends somewhere below it
        const far = Math.max(...p.goals.map(g => Math.min(...route.line.map(x => dist(x, g.at))))); if (far > 180) continue;
        const h: Profile = await heights(route.line); sig.throwIfAborted(); const times = pace(h, 0, true, v), time = times[times.length - 1]; if (!H.fits(time, w.hours)) continue;
        let under: H.Ground | null = null; if (s.server) try { await turn(sig); under = await H.groundOf(route.line, sig); } catch { sig.throwIfAborted(); }
        if (under && under.sac > v.sac) continue; // never harder than asked for, whatever the router thought
        const { up, down: dn } = climb(h), car = p.park ? cars.get(p.park.id)! : null, best = Math.max(...p.goals.map(g => worthy.find(x => x.p.id === g.id)!.w)) + (p.goals.length > 1 ? .25 : 0);
        const k = time / (route.time || time); route = { ...route, time: Math.round(time), steps: route.steps.map(x => ({ ...x, time: x.time * k })), tempo: { flat: v.flat, up: v.up, down: v.down }, hard: v.sac };
        const hike = { id: p.goals.map(g => g.id).join("+") + "@" + (p.park?.id ?? "here"), goals: p.goals, park: p.park, from, drive: car?.time ?? 0, km: car ? car.length / 1000 : 0, route, time, up, down: dn, top: H.summit(h), loop, path: under?.path ?? .5, paved: under?.paved ?? .2, sac: under ? Math.max(1, under.sac) : null, sky: air.get(top(p).id) ?? null };
        if (!hike.sky) try { hike.sky = (await weatherAtGoals([{ at: top(p).at, e: high(top(p)) }], start, start + w.hours * 3600000, sig))[0]; } catch { sig.throwIfAborted(); }
        const score = H.rate(hike, w, best); if (!score || sig.aborted) continue;
        p.goals.forEach(g => shown.add(g.name)); s.hikes = [...s.hikes, { ...hike, score }].sort((a, b) => b.score - a.score); down = 0; if (s.view === "hike" && !s.picked) draw(s.hikes.length === 1);
      } catch (e: any) { sig.throwIfAborted(); failed = e; if (e.message === t("routeServerDown")) down++; }
    }
    if (s.hikes.length > 2) s.hikes = s.hikes.filter(h => h.score > 15); // a dull one only when there is little else
    s.hiking = ""; if (s.view === "hike" && !s.picked) draw(); if (!s.hikes.length) s.hikeError = down > 1 ? failed.message : t(more ? "hike.noMore" : "hike.none"); save();
  } catch (e: any) { if (sig.aborted) return; s.hiking = ""; s.hikeError = navigator.onLine ? (e.name === "TypeError" ? t("searchDown") : e.message) : t("hike.offline"); }
}
/** The hikes stay for the next day: a plan made in the evening is there in the morning, at the car park too. */
function save() { try { keep("hikes", s.hikes); keep("hikeFor", s.hikeFor); } catch { /* a full store only costs the memory of it */ } }

/* ---- the hour, the choice, and off you go ---- */
/** When to set out: the hour somebody chose while it lies ahead, else now, or tomorrow at eight if the light would not last. */
export const leaving = (at: Pt | null, now = new Date()): Date => (s.hikeWhen && s.hikeWhen > now.getTime() - 600000 ? new Date(s.hikeWhen) : (at && H.firstStart(now, at, s.hikeWish)) || now);
/** Setting out on foot from the car park of a hike. A plan of yesterday starts now. */
export const footAt = (h: H.Hike): number => { const at = (s.hikeFor ?? 0) + h.drive * 1000; return at > Date.now() - 3600000 ? at : Date.now(); };
export const old = () => (s.hikeFor ?? 0) < Date.now() - 6 * 3600000;
export function setWish(w: Partial<H.Wish>) { s.hikeWish = { ...s.hikeWish, ...w }; keep("hikeWish", s.hikeWish); }
/** Puts the hikes, or the chosen one, on the map. */
export function draw(look = true) {
  const h = s.picked; C.setPin(null); C.setResults([], "", "");
  if (h) { C.setEnds([...(h.park ? [{ at: h.park.at, label: "P", last: false }] : []), ...h.goals.map(g => ({ at: g.at, label: "", last: true }))]); s.mode = "pedestrian"; s.when = new Date(footAt(h)); s.routes = [plain(h.route)]; s.stops = [h.park ? { place: plain(h.park) } : { place: { ...atPoint(h.route.line[0]), name: t("start") } }, ...h.goals.map(g => ({ place: plain(g) })), { place: h.park ? plain(h.park) : { ...atPoint(h.route.line[0]), name: t("start") } }]; A.choose(0); if (look) C.fit(h.route.line); }
  else { s.routes = []; s.profile = null; s.ahead = null; C.setRoutes(s.hikes.map(x => x.route), -1); C.setEnds(s.hikes.map((x, i) => ({ at: x.goals[0].at, label: String(i + 1), last: false }))); if (look && s.hikes.length) C.fit(s.hikes.flatMap(x => x.route.line)); }
  A.updateLight();
}
export function pick(h: H.Hike | null) { s.picked = h ? plain(h) : null; if (h) s.detent = "half"; draw(); }
/** Leaving the hikes: the map is empty again and the way of travel is what it was. */
export function leave() { stop(); s.picked = null; s.routes = []; s.stops = []; s.profile = null; s.ahead = null; s.when = null; s.mode = load("mode", "bicycle"); C.setRoutes([], 0); C.setEnds([]); }
export function driveThere(h: H.Hike) { s.when = null; A.routeTo(h.park!, "auto"); }
export function driveBack(h: H.Hike) { s.when = null; const near = s.home && dist(s.home.at, h.from) < 300 ? s.home : null; A.routeTo(near ?? { ...atPoint(h.from), name: t("hike.whence") }, "auto"); }
