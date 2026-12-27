// Everything around the place on the card, gathered from many sources at once. Each part comes when it comes, and one that fails is left out.
import * as C from "../map/controller";
import { landAround, lieAt } from "../map/heights";
import { weatherAt } from "../map/weather";
import { articles, photos, photosAlong, sunshine, type Air, type Article, type Day, type Lie, type Photo } from "../../shared/point";
import { whereabouts } from "./fallback";
import type { Pt } from "../../shared/geo";
import type { Place } from "../../shared/places";
import { near, type Cam, type Row } from "../../shared/webcams";
import { openUrl } from "./native";

type Around = { lie: Lie | null; air: Air | null; hour: number | null; days: Day[]; sun: [number, number][] | null; where: { way: string; area: string } | null; articles: Article[]; ground: { kinds: string[]; parks: string[] } | null; photos: Photo[] | null | "failed"; cams: Cam[]; open: number | null };
const none = (): Around => ({ lie: null, air: null, hour: null, days: [], sun: null, where: null, articles: [], ground: null, photos: null, cams: [], open: null });
let list: Promise<Row[]> | null = null;
const webcams = () => (list ??= fetch("/webcams.json").then(r => r.json())).catch(e => { list = null; throw e; });
export const around = $state<Around>(none());

/** The photos along a way, on the map and for the panel; what it returns takes them away again. The last way is remembered. */
let walked: { key: string; list: Photo[] } | null = null;
export function lookAlong(line: Pt[]): () => void {
  const c = new AbortController(), key = [line.length, line[0], line[line.length >> 1], line[line.length - 1]].join(), show = (l: Photo[]) => { if (c.signal.aborted) return; walked = { key, list: l }; around.photos = l; C.setPhotos(l, i => { around.open = i; }); };
  Object.assign(around, none()); C.setPhotos([], () => {});
  if (walked?.key === key) show(walked.list); else photosAlong(line, c.signal).then(show, () => { if (!c.signal.aborted) around.photos = "failed"; });
  return () => { c.abort(); C.setPhotos([], () => {}); Object.assign(around, none()); };
}
/** Starts looking; what it returns stops it and clears the map again. */
export function look(p: Place, now: Date, weather: boolean): () => void {
  const c = new AbortController(), on = <T,>(job: Promise<T>, take: (x: T) => void) => job.then(x => { if (!c.signal.aborted) take(x); }, () => {}), at = [...p.at] as Place["at"];
  Object.assign(around, none()); C.setPhotos([], () => {}); C.setCams([], () => {});
  photos(at, c.signal).then(l => { if (c.signal.aborted) return; around.photos = l; C.setPhotos(l, i => { around.open = i; }); }, () => { if (!c.signal.aborted) around.photos = "failed"; });
  on(webcams(), all => { around.cams = near(all, at); C.setCams(around.cams, x => openUrl(x.url)); });
  on(articles(at, c.signal), l => { around.articles = l; });
  if (!p.osm) on(whereabouts(at, c.signal), w => { around.where = w; });
  const ground = () => { if (!c.signal.aborted) around.ground = C.coverAt(at); }; if (C.map.loaded()) ground(); else C.map.once("idle", ground);
  on(lieAt(at), async l => {
    around.lie = l; if (!l) return; const land = await landAround(at); if (c.signal.aborted) return;
    around.sun = sunshine(land.ground, at, l.e, now);
    if (!weather) return; const hour = Math.abs(now.getTime() - Date.now()) < 1800000 ? null : Math.round(now.getTime() / 3600000) * 3600000;
    // Open-Meteo counts requests by the minute and refuses more; while the card is open it is asked again
    for (const wait of [0, 15000, 45000]) {
      if (wait) await new Promise(r => setTimeout(r, wait)); if (c.signal.aborted) return;
      try { const w = await weatherAt(at, l.e, land.low && land.low.e < l.e ? land.low : { at, e: l.e }, hour, c.signal); if (c.signal.aborted) return; around.air = w.air; around.days = w.days; around.hour = hour; return; } catch { if (c.signal.aborted) return; }
    }
  });
  return () => { c.abort(); C.map.off("idle", ground); C.setPhotos([], () => {}); C.setCams([], () => {}); Object.assign(around, none()); };
}
