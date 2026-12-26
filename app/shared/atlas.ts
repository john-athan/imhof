// The register at the back of the atlas: places read out of the map tiles, for when no search service answers. It knows
// what the map shows, so towns, summits, stops, shops and streets, but no opening hours and nothing that has no name.
import { lonLat, readTile } from "./tile";
import { dist, type Pt } from "./geo";
import { osmOfTile, type Place } from "./places";
import { CATEGORIES, kindName } from "./names";
import { GOALS } from "./hike";
import { nameKeys, t } from "./i18n";

export type Entry = { id: string; osm?: string; name: string; all: string; key?: string; value: string; at: Pt; big: number; line?: Pt[] };
export type Sheet = { entries: Entry[]; houses: { n: string; at: Pt }[] };
/** ß, umlauts, accents and the short form of street do not count. */
export const fold = (s: string) => s.toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ae|oe|ue/g, m => m[0]).replace(/str(\.|(?=\s|$))/g, "strasse").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const KEYS = new Map([...CATEGORIES.flatMap(c => c.tags), ...GOALS].map(x => x.split(":").reverse() as [string, string]));
/** The tiles keep a mountain hut among the restaurants; its name gives it away. */
const HUT = /hütte|haus am berg|schutzhaus|berggast|\balm\b|alm$|\bhut\b|rifugio|refuge|chalet/i, NOHUT = /pizza|imbiss|grill|döner|burger/i;
/** How far a place is known: a city beats a village beats a kiosk. */
const TOWN: Record<string, number> = { country: 9, state: 8, city: 8, town: 6, village: 4.5, island: 4, suburb: 3.5, hamlet: 3, quarter: 3, neighbourhood: 2.5, isolated_dwelling: 2 };

export function sheet(b: Uint8Array, z: number, x: number, y: number): Sheet {
  const L = readTile(b, n => ["place", "mountain_peak", "poi", "water_name", ...(z >= 14 ? ["transportation_name", "housenumber"] : [])].includes(n)), entries: Entry[] = [], houses: Sheet["houses"] = [];
  for (const [layer, { extent, features }] of Object.entries(L)) for (const f of features) {
    const q = f.props, place = (p: [number, number]) => lonLat(x + p[0] / extent, y + p[1] / extent, 2 ** z), first = f.parts[0]; if (!first?.length) continue;
    const mid = first[first.length >> 1]; if (layer !== "transportation_name" && (mid[0] < 0 || mid[1] < 0 || mid[0] >= extent || mid[1] >= extent)) continue; // the neighbour has it
    if (layer === "housenumber") { if (q.housenumber) houses.push({ n: String(q.housenumber).toLowerCase(), at: place(mid) }); continue; }
    let value: string = layer === "poi" ? q.subclass ?? q.class : q.class; const called = nameKeys().map(k => q[k]).find(Boolean) as string | undefined; if (!called && !(layer === "poi" && KEYS.has(value))) continue;
    if (called && ["restaurant", "cafe", "biergarten", "guest_house", "chalet"].includes(value) && HUT.test(called) && !NOHUT.test(called)) value = "alpine_hut";
    const name = called ?? kindName(value, KEYS.get(value));
    const osm = osmOfTile(f.id), all = called ? fold([...new Set([name, q.name, q["name:en"], q["name:de"], q["name:latin"]].filter(Boolean))].join(" ")) : "", at = place(mid), id = osm ?? `t${at.map(v => v.toFixed(5))}`, base = { id, osm, name, all, at };
    if (layer === "place") entries.push({ ...base, key: "place", value: q.class, big: (TOWN[q.class] ?? 2) + Math.max(0, 12 - (q.rank ?? 12)) * .12 });
    else if (layer === "mountain_peak") entries.push({ ...base, key: "natural", value: q.class ?? "peak", big: 4.5 - .4 * (q.rank ?? 6) + (q.ele ?? 0) / 4000 });
    else if (layer === "water_name") entries.push({ ...base, key: "natural", value: "water", big: 3.5 });
    else if (layer === "transportation_name") { if (/_construction$/.test(q.class) || q.class === "rail" || q.class === "ferry") continue; entries.push({ ...base, id: `s${all}/${x}/${y}`, osm: undefined, key: "highway", value: "residential", big: 2, line: first.map(place) }); }
    else entries.push({ ...base, key: KEYS.get(value) ?? (q.class === "shop" ? "shop" : undefined), value, big: (called ? 2.2 : .5) - .02 * Math.min(40, q.rank ?? 40) });
  }
  return { entries, houses };
}
/** The town or village somebody would name with a place. */
function town(at: Pt, towns: Entry[]): string {
  let best = "", d = Infinity; for (const x of towns) { const s = dist(at, x.at) / ({ city: 4, town: 2, village: 1 } as Record<string, number>)[x.value]; if (s < d) { d = s; best = x.name; } } return d < 6000 ? best : "";
}
const towns = (l: Sheet[]) => l.flatMap(x => x.entries.filter(e => e.value === "city" || e.value === "town" || e.value === "village"));
const toPlace = (e: Entry, ts: Entry[]): Place => { const near = e.key === "place" && e.value !== "suburb" ? "" : town(e.at, ts); return { id: e.id, osm: e.osm, name: e.name, kind: kindName(e.value, e.key), key: e.key, value: e.value, address: near === e.name ? "" : near, at: e.at }; };

/** What fits the words. Every word has to begin a word of the name, of what the place is or of the town it lies in. */
export function lookUp(q: string, near: Pt, sheets: Sheet[], max = 12): Place[] {
  const want = fold(q); if (want.length < 2) return []; const words = want.split(" "), ts = towns(sheets), house = words.length > 1 && /^\d+[a-z]?$/.test(words[words.length - 1]) ? words[words.length - 1] : "", plain = house ? words.slice(0, -1) : words;
  const hits: { e: Entry; s: number }[] = [], begins = (text: string, w: string) => text.startsWith(w) || text.includes(" " + w);
  for (const { entries } of sheets) for (const e of entries) {
    const street = e.key === "highway", ask = street ? plain : words; if (!ask.some(w => begins(e.all, w)) && !begins(fold(kindName(e.value, e.key)), ask[0])) continue;
    const rest = ask.filter(w => !begins(e.all, w)); let s = rest.length ? 0 : e.all === ask.join(" ") || fold(e.name) === ask.join(" ") ? 3 : e.all.startsWith(ask.join(" ")) ? 2 : 1;
    if (rest.length) { const more = fold(kindName(e.value, e.key) + " " + town(e.at, ts)); if (!rest.every(w => begins(more, w))) continue; s = rest.length < ask.length ? .8 : .3; }
    hits.push({ e, s: s * 1.6 + e.big * .8 - Math.log2(1 + dist(near, e.at) / 2000) * .75 });
  }
  const out: Place[] = [], had: Entry[] = [];
  for (const { e } of hits.sort((a, b) => b.s - a.s)) {
    if (out.length === max) break; if (had.some(h => h.id === e.id || (h.name === e.name && h.value === e.value && dist(h.at, e.at) < (e.key === "highway" ? 2500 : 250)))) continue; had.push(e); const p = toPlace(e, ts);
    if (house && e.key === "highway") { const lines = hits.filter(h => h.e.name === e.name && h.e.line && dist(h.e.at, e.at) < 2500).map(h => h.e.line!); let d = 60, at: Pt | null = null; for (const x of sheets) for (const h of x.houses) if (h.n === house) for (const l of lines) for (let i = 1; i < l.length; i++) { const k = off(h.at, l[i - 1], l[i]); if (k < d) { d = k; at = h.at; } } if (at) { out.push({ ...p, id: `h${at.map(v => v.toFixed(5))}`, name: `${e.name} ${house}`, kind: t("kind.address"), at }); continue; } }
    out.push(p);
  }
  return out;
}
/** Everything of these kinds (as `amenity:cafe`) around a point, the nearest first. */
export function ofKind(tags: string[], at: Pt, km: number, sheets: Sheet[], max = 50): Place[] {
  const v = new Set(tags.map(x => x.split(":")[1])), all = new Map<string, Entry>(); for (const { entries } of sheets) for (const e of entries) if (v.has(e.value) && e.key !== "place" && e.key !== "highway" && dist(at, e.at) <= km * 1000) all.set(e.id, e);
  const ts = towns(sheets); return [...all.values()].sort((a, b) => dist(at, a.at) - dist(at, b.at)).slice(0, max).map(e => toPlace(e, ts));
}
/** The address of a point: the nearest house number with its street, else the street, else null. */
export function addressAt(at: Pt, sheets: Sheet[]): { name: string; address: string } | null {
  let house: { n: string; at: Pt } | null = null, dh = 45; for (const x of sheets) for (const h of x.houses) { const d = dist(at, h.at); if (d < dh) { dh = d; house = h; } }
  const from = (house as { at: Pt } | null)?.at ?? at; let street = "", ds = 90; for (const { entries } of sheets) for (const e of entries) if (e.line && e.key === "highway") for (let i = 1; i < e.line.length; i++) { const d = off(from, e.line[i - 1], e.line[i]); if (d < ds) { ds = d; street = e.name; } }
  const near = town(at, towns(sheets)); return street ? { name: [street, (house as { n: string } | null)?.n].filter(Boolean).join(" "), address: near } : near ? { name: near, address: "" } : null;
}
function off(p: Pt, a: Pt, b: Pt): number { const k = Math.cos(p[1] * Math.PI / 180), ax = (a[0] - p[0]) * k, ay = a[1] - p[1], dx = (b[0] - a[0]) * k, dy = b[1] - a[1], q = dx * dx + dy * dy, s = q ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / q)) : 0; return Math.hypot(ax + s * dx, ay + s * dy) * 111195; }
