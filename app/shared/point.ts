// What is known about any point on the map: how the ground lies, when the sun gets there, what the air does at that height,
// where it is, what is written about the surroundings and who took a picture there. Pure, or with the fetch handed in.
import { SRC } from "./sources";
import { bearing, dist, lengths, pointAt, snap, type Pt } from "./geo";
import { lang } from "./i18n";
import { sun } from "./sun";
import { decks, sky, type Deck, type Sky, type Values } from "./weather";

type F = typeof fetch;
/** `facing` in degrees from north, the way water would run. */
export type Lie = { e: number; slope: number; facing: number };
/** From nine heights around the point, row by row from the north-west, `cell` metres apart (Horn's method, as GIS tools do it). */
export function lie(h: number[], cell: number): Lie {
  const [a, b, c, d, e, f, g, i, j] = h, x = (c + 2 * f + j - a - 2 * d - g) / (8 * cell), y = (g + 2 * i + j - a - 2 * b - c) / (8 * cell); // rising to the east, rising to the south
  return { e, slope: Math.atan(Math.hypot(x, y)) * 180 / Math.PI, facing: (Math.atan2(-x, y) * 180 / Math.PI + 360) % 360 };
}
/** 0 north, 1 north-east and so on. */
export const eighth = (deg: number) => Math.round(((deg % 360) + 360) % 360 / 45) % 8;

const R = 6371000;
export const beside = (at: Pt, deg: number, m: number): Pt => { const a = deg * Math.PI / 180; return [at[0] + Math.sin(a) * m / (111320 * Math.cos(at[1] * Math.PI / 180)), at[1] + Math.cos(a) * m / 111320]; };
/** How high the land stands in the sky in one direction, in degrees. The earth curves away and the air bends the light back a little. */
export function horizon(ground: (p: Pt) => number | null, at: Pt, e: number, deg: number, far = 20000): number {
  let top = -90; for (let m = 120; m < far; m *= 1.045) { const h = ground(beside(at, deg, m)); if (h !== null) top = Math.max(top, Math.atan((h - e - 2 - m * m * .87 / (2 * R)) / m) * 180 / Math.PI); }
  return top;
}
/** When the sun reaches the point on that day, over the mountains and as if there were no clouds. */
export function sunshine(ground: (p: Pt) => number | null, at: Pt, e: number, day: Date): [number, number][] {
  const from = new Date(day).setHours(0, 0, 0, 0), known = new Map<number, number>(), out: [number, number][] = [], STEP = 300000;
  for (let t = from; t < from + 86400000; t += STEP) {
    const s = sun(new Date(t), at[1], at[0]); if (s.altitude < -.8) continue;
    const a = Math.round(s.azimuth / 2) * 2; if (!known.has(a)) known.set(a, Math.max(-.8, horizon(ground, at, e, a)));
    if (s.altitude <= known.get(a)!) continue; const l = out[out.length - 1];
    if (l && t - l[1] <= 2 * STEP) l[1] = t; else out.push([t, t]);
  }
  return out.filter(x => x[1] > x[0]);
}

export const POINT = "temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,precipitation,freezing_level_height,snow_depth,visibility";
export const DAYS = "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum";
export type Air = { sky: Sky; temp: number; feels: number; wind: number; gusts: number; from: number; humid: number; rain: number; melt: number; snow: number | null; sight: number | null; cloud: { how: "in" | "over" | "under"; base: number; top: number } | null };
export type Day = { day: string; sky: Sky; max: number; min: number; rain: number; snow: number };
/** `v` at the point, `low` at the lowest ground close by, where a deck that lies in the valley has its foot. */
export function air(v: Values, e: number, low: { e: number; v: Values }): Air {
  const n = (k: string) => v[k] ?? 0, all = decks({ ...v, temperature_2m: low.v.temperature_2m ?? null, dew_point_2m: low.v.dew_point_2m ?? null }, low.e), say = (how: "in" | "over" | "under", d?: Deck) => d && { how, base: d.base, top: d.top };
  return { sky: sky(n("weather_code")), temp: Math.round(n("temperature_2m")) || 0, feels: Math.round(v.apparent_temperature ?? n("temperature_2m")) || 0, wind: Math.round(n("wind_speed_10m")), gusts: Math.round(n("wind_gusts_10m")), from: n("wind_direction_10m"), humid: Math.round(n("relative_humidity_2m")), rain: n("precipitation"), melt: (v.freezing_level_height ?? e + n("temperature_2m") / .0065) - 250, snow: v.snow_depth ?? null, sight: v.visibility ?? null,
    cloud: say("in", all.find(d => e >= d.base && e <= d.top)) ?? say("over", all.find(d => d.base > e)) ?? say("under", all.findLast(d => d.top < e)) ?? null };
}
export const days = (d: Record<string, any[]>): Day[] => d.time.map((day: string, i: number) => ({ day, sky: sky(d.weather_code[i] ?? 0), max: Math.round(d.temperature_2m_max[i]) || 0, min: Math.round(d.temperature_2m_min[i]) || 0, rain: Math.round(d.precipitation_sum[i] ?? 0), snow: Math.round(d.snowfall_sum[i] ?? 0) }));

/** The path or street, and the parish, county and state around it. */
export async function whereabouts(at: Pt, signal?: AbortSignal, f: F = fetch): Promise<{ way: string; area: string } | null> {
  const r = await f(`${SRC.nominatim}/reverse?format=jsonv2&lat=${at[1].toFixed(5)}&lon=${at[0].toFixed(5)}&zoom=17&accept-language=${lang()}`, { signal }); if (!r.ok) return null;
  const a = (await r.json()).address; if (!a) return null; const town = a.city ?? a.town ?? a.village ?? a.municipality ?? a.hamlet;
  return { way: a.road ?? a.path ?? a.footway ?? a.pedestrian ?? "", area: [...new Set([town, a.county, a.state, a.country].filter(Boolean))].slice(0, 3).join(", ") };
}
export type Article = { title: string; m: number; url: string };
export async function articles(at: Pt, signal?: AbortSignal, f: F = fetch): Promise<Article[]> {
  const host = `https://${lang()}.wikipedia.org`, r = await f(`${host}/w/api.php?action=query&format=json&origin=*&list=geosearch&gscoord=${at[1].toFixed(5)}|${at[0].toFixed(5)}&gsradius=5000&gslimit=4`, { signal }); if (!r.ok) return [];
  return ((await r.json()).query?.geosearch ?? []).map((x: any) => ({ title: x.title, m: x.dist, url: `${host}/wiki/${encodeURIComponent(x.title.replaceAll(" ", "_"))}` }));
}

/** A photo and the place it was taken from. `m` metres from the point looked at, or from the way, and then `along` metres after its start. */
export type Photo = { along?: number; file: string; title: string; at: Pt; m: number; deg: number; thumb: string; full: string; w: number; h: number };
/** Commons serves pictures only in certain widths; the next larger one than a phone needs, else the original. */
const larger = (i: any): string => { const w = [1280, 960].find(x => x < i.width); return w && /\/330px-/.test(i.thumburl) ? i.thumburl.replace("/330px-", `/${w}px-`) : i.url; };
export function photosOf(answer: any, at: Pt): Photo[] {
  return ((answer.query?.pages ?? []) as any[]).flatMap(p => {
    const i = p.imageinfo?.[0], c = p.coordinates?.[0]; if (!i?.thumburl || !c) return []; const q: Pt = [c.lon, c.lat];
    return [{ file: p.title, title: p.title.replace(/^File:/, "").replace(/\.\w+$/, "").replaceAll("_", " "), at: q, m: dist(at, q), deg: bearing(at, q), thumb: i.thumburl, full: larger(i), w: i.width, h: i.height }];
  }).sort((a, b) => a.m - b.m);
}
/** Only photographs: around a mountain most files with coordinates are aerial survey sheets in TIFF. */
export async function photos(at: Pt, signal?: AbortSignal, f: F = fetch, around = "3km"): Promise<Photo[]> {
  const near = `nearcoord:${around},${at[1].toFixed(5)},${at[0].toFixed(5)}`, q = new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", generator: "search", gsrsearch: `filemime:image/jpeg ${near} boost-${near}`, gsrnamespace: "6", gsrlimit: "40", prop: "imageinfo|coordinates", iiprop: "url|size", iiurlwidth: "330", colimit: "50" });
  const r = await f(`${SRC.commons}?${q}`, { signal }); if (!r.ok) throw new Error(String(r.status)); return photosOf(await r.json(), at);
}
/** Where to ask for photos along a way: every two and a half kilometres, at eight places at most, and only once where the way comes back.
 *  Rounded to about a hundred metres: the service need not know the way itself. */
export function stands(line: Pt[]): { at: Pt; r: number }[] {
  const len = lengths(line), all = len[len.length - 1], n = Math.min(8, Math.max(1, Math.ceil(all / 2500))), gap = all / n, r = Math.min(3000, Math.max(600, Math.round(gap / 2 + 400))), out: { at: Pt; r: number }[] = [];
  for (let i = 0; i < n; i++) { const p = pointAt(line, len, (i + .5) * gap).at, at: Pt = [+p[0].toFixed(3), +p[1].toFixed(3)]; if (out.every(o => dist(o.at, at) > r * .5)) out.push({ at, r }); }
  return out;
}
/** The photos taken within `far` metres of the way, in the order you pass them, and no more than two from each twelfth of it, so that no one place fills the list. */
export function besideWay(list: Photo[], line: Pt[], far = 250): Photo[] {
  const len = lengths(line), all = len[len.length - 1] || 1, full = new Map<number, number>();
  return [...new Map(list.map(p => [p.file, p])).values()].map(p => { const s = snap(line, len, p.at); return { ...p, m: s.off, along: s.along, deg: bearing(s.at, p.at) }; }).filter(p => p.m <= far).sort((a, b) => a.m - b.m)
    .filter(p => { const k = Math.min(11, Math.floor(p.along / all * 12)), n = full.get(k) ?? 0; full.set(k, n + 1); return n < 2; }).sort((a, b) => a.along - b.along);
}
/** One question after the other, as Commons asks of its guests. A place that fails is left out; only when all fail there is an error. */
export async function photosAlong(line: Pt[], signal?: AbortSignal, f: F = fetch): Promise<Photo[]> {
  const got: Photo[] = []; let ok = 0, last: unknown;
  for (const s of stands(line)) try { got.push(...await photos(s.at, signal, f, `${s.r}m`)); ok++; } catch (e) { if (signal?.aborted) throw e; last = e; }
  if (!ok) throw last; return besideWay(got, line);
}
export type Credit = { by: string; licence: string; taken: string; text: string };
const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", apos: "'" };
/** Commons writes these fields as HTML; here they are only ever shown as text. */
export const plain = (html = "") => html.replace(/<(style|script)[\s\S]*?<\/\1>/gi, "").replace(/<[^>]*>/g, " ").replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, d, x, n) => (d || x ? String.fromCodePoint(Math.min(0x10ffff, d ? Number(d) : parseInt(x, 16))) : NAMED[n] ?? all)).replace(/\s+/g, " ").replace(/ ([,.;:)])/g, "$1").trim();
export async function credit(file: string, f: F = fetch): Promise<Credit> {
  const q = new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", titles: file, prop: "imageinfo", iiprop: "extmetadata", iiextmetadatafilter: "Artist|LicenseShortName|DateTimeOriginal|ImageDescription", iiextmetadatalanguage: lang() });
  const m = (await (await f(`${SRC.commons}?${q}`)).json()).query?.pages?.[0]?.imageinfo?.[0]?.extmetadata ?? {}, v = (k: string) => plain(m[k]?.value);
  return { by: v("Artist"), licence: v("LicenseShortName"), taken: /\d{4}(-\d\d(-\d\d)?)?/.exec(v("DateTimeOriginal"))?.[0] ?? "", text: v("ImageDescription") };
}
export const commonsPage = (file: string) => `https://commons.wikimedia.org/wiki/${encodeURIComponent(file.replaceAll(" ", "_"))}`;
