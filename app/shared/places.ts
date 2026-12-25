// Finding places and learning about them: Photon for search, Nominatim for one object's tags, Wikidata, Wikipedia and
// Commons for a text and a picture. Every function takes the fetch it uses, so tests run without the network.
import { SRC } from "./sources";
import { dist, type Pt } from "./geo";
import { kindName } from "./names";
import { lang, t } from "./i18n";

export type Place = { id: string; name: string; kind: string; key?: string; value?: string; address: string; at: Pt; osm?: string; box?: [number, number, number, number] };
export type Details = { hours?: string; phone?: string; website?: string; email?: string; cuisine?: string; wheelchair?: string; ele?: string; text?: string; image?: string; imageCredit?: string; wiki?: string; diet?: string[]; outdoor?: boolean; fee?: string; address?: string; operator?: string; capacity?: string; stars?: string };
type F = typeof fetch;

export function fromPhoton(f: any): Place {
  const q = f.properties, street = [q.street, q.housenumber].filter(Boolean).join(" "), isStreet = q.type === "street" || q.osm_key === "highway";
  const name = q.name ?? (street || q.city || t("kind.place"));
  const town = [q.postcode, q.city ?? q.county].filter(Boolean).join(" "), abroad = q.countrycode && q.countrycode !== "DE" ? q.country : "";
  const local = q.osm_key === "place" || q.osm_key === "boundary";
  const address = (local ? [q.state !== q.name ? q.state : "", q.country] : [street && street !== name ? street : isStreet ? q.district : "", town, abroad]).filter(Boolean).join(", ");
  const e = q.extent;
  return { id: `${q.osm_type}${q.osm_id}`, osm: `${q.osm_type}${q.osm_id}`, name, kind: q.name || isStreet ? kindName(q.osm_value, q.osm_key) : t("kind.address"), key: q.osm_key, value: q.osm_value, address, at: f.geometry.coordinates, ...(e ? { box: [e[0], e[3], e[2], e[1]] as any } : {}) };
}
/** "48.137, 11.575" and its relatives, so pasted coordinates are found without the network. */
export function coordinates(text: string): Pt | null {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])?[\s,;]+(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EOW])?\s*$/i.exec(text); if (!m) return null;
  const lat = Number(m[1]) * (/s/i.test(m[2] ?? "") ? -1 : 1), lon = Number(m[3]) * (/w/i.test(m[4] ?? "") ? -1 : 1);
  return Math.abs(lat) <= 85 && Math.abs(lon) <= 180 ? [lon, lat] : null;
}
export async function search(text: string, near: Pt, zoom: number, signal?: AbortSignal, f: F = fetch): Promise<Place[]> {
  const c = coordinates(text); if (c) return [atPoint(c)];
  const u = new URL(SRC.photon + "/api/"); u.searchParams.set("q", text); u.searchParams.set("lang", lang()); u.searchParams.set("limit", "12");
  u.searchParams.set("lat", near[1].toFixed(4)); u.searchParams.set("lon", near[0].toFixed(4)); u.searchParams.set("zoom", String(Math.round(Math.min(16, Math.max(8, zoom))))); u.searchParams.set("location_bias_scale", "0.3");
  const r = await f(u, { signal }); if (!r.ok) throw new Error(t("searchDown"));
  const seen = new Set<string>(), out: Place[] = [];
  for (const x of (await r.json()).features) { const p = fromPhoton(x), k = `${p.name}|${p.address}|${p.kind}`; if (p.value === "platform" || p.value === "stop_position" || seen.has(k) || seen.has(p.id)) continue; seen.add(k); seen.add(p.id); out.push(p); }
  return out;
}
export async function category(tags: string[], at: Pt, radiusKm: number, signal?: AbortSignal, f: F = fetch): Promise<Place[]> {
  const u = new URL(SRC.photon + "/reverse"); u.searchParams.set("lon", at[0].toFixed(5)); u.searchParams.set("lat", at[1].toFixed(5)); u.searchParams.set("limit", "50"); u.searchParams.set("radius", String(Math.min(25, Math.max(.4, radiusKm)).toFixed(1))); u.searchParams.set("lang", lang());
  for (const t of tags) u.searchParams.append("osm_tag", t);
  const r = await f(u, { signal }); if (!r.ok) throw new Error(t("searchDown"));
  const all = new Map(((await r.json()).features as any[]).map(fromPhoton).map(p => [p.id, p])); // one object can match two tags
  return [...all.values()].sort((a, b) => dist(at, a.at) - dist(at, b.at));
}
export const atPoint = (at: Pt): Place => ({ id: `p${at[0].toFixed(6)},${at[1].toFixed(6)}`, name: t("point.marked"), kind: t("point.kind"), address: `${at[1].toFixed(5)}, ${at[0].toFixed(5)}`, at });
/** A dropped pin takes the name of the nearest address, if one is near. */
export async function nearest(at: Pt, f: F = fetch): Promise<Place> {
  const p = atPoint(at);
  try { const r = await f(`${SRC.photon}/reverse?lon=${at[0].toFixed(6)}&lat=${at[1].toFixed(6)}&lang=${lang()}&limit=1&layer=house&layer=street`); const x = (await r.json()).features?.[0]; if (!x) return p; const q = fromPhoton(x); return dist(at, q.at) < 80 ? { ...p, name: [x.properties.street ?? q.name, x.properties.housenumber].filter(Boolean).join(" "), kind: t("kind.address"), address: [x.properties.postcode, x.properties.city].filter(Boolean).join(" ") } : p; } catch { return p; }
}
/** Planetiler writes the OSM id into a tile feature's id: id * 10 + 1 node, 2 way, 3 relation. */
export const osmOfTile = (id: unknown): string | undefined => { const n = Number(id), t = ["", "N", "W", "R"][n % 10]; return Number.isSafeInteger(n) && n > 10 && t ? t + Math.floor(n / 10) : undefined; };

export function fromTags(t: Record<string, string>): Details {
  const d: Details = {};
  d.hours = t.opening_hours; d.phone = (t["contact:phone"] ?? t.phone)?.split(";")[0].trim(); d.email = t["contact:email"] ?? t.email;
  const web = t["contact:website"] ?? t.website ?? t.url; if (web) d.website = /^https?:/.test(web) ? web : "https://" + web;
  if (t.cuisine) d.cuisine = t.cuisine; if (t.wheelchair) d.wheelchair = t.wheelchair; if (t.ele) d.ele = t.ele; if (t.operator) d.operator = t.operator; if (t.capacity) d.capacity = t.capacity; if (t.stars) d.stars = t.stars; if (t.fee) d.fee = t.fee;
  if (t.outdoor_seating === "yes") d.outdoor = true;
  const diet = [["diet:vegan", "vegan"], ["diet:vegetarian", lang() === "de" ? "vegetarisch" : "vegetarian"], ["diet:gluten_free", lang() === "de" ? "glutenfrei" : "gluten free"], ["diet:halal", "halal"], ["diet:kosher", lang() === "de" ? "koscher" : "kosher"]].filter(([k]) => t[k] === "yes" || t[k] === "only").map(x => x[1]); if (diet.length) d.diet = diet;
  return d;
}
export async function details(osm: string, f: F = fetch): Promise<{ place?: { name?: string; address?: string }; details: Details; wikidata?: string; wikipedia?: string }> {
  const r = await f(`${SRC.nominatim}/lookup?osm_ids=${osm}&format=jsonv2&extratags=1&accept-language=${lang()}`); if (!r.ok) throw new Error(String(r.status));
  const x = (await r.json())[0]; if (!x) return { details: {} };
  const t = x.extratags ?? {}, a = x.address ?? {}, road = [a.road ?? a.pedestrian ?? a.footway ?? a.square, a.house_number].filter(Boolean).join(" ");
  const address = [road, [a.postcode, a.city ?? a.town ?? a.village ?? a.municipality].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return { place: { name: x.name || undefined, address }, details: fromTags(t), wikidata: t.wikidata, wikipedia: t.wikipedia };
}
export async function story(wikidata?: string, wikipedia?: string, f: F = fetch): Promise<Pick<Details, "text" | "image" | "wiki" | "imageCredit">> {
  const out: Pick<Details, "text" | "image" | "wiki" | "imageCredit"> = {}; let title = wikipedia?.startsWith(lang() + ":") ? wikipedia.slice(3) : undefined;
  if (wikidata && /^Q\d+$/.test(wikidata)) { // the id comes from an OSM tag that anyone can edit, and goes into a URL
    try {
      const e = (await (await f(`${SRC.wikidata}?origin=*&action=wbgetentities&ids=${wikidata}&props=claims|sitelinks&sitefilter=${lang()}wiki&format=json`)).json()).entities?.[wikidata];
      const file = e?.claims?.P18?.[0]?.mainsnak?.datavalue?.value; if (file) { out.image = `${SRC.commonsFile}${encodeURIComponent(file)}?width=900`; out.imageCredit = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(" ", "_"))}`; }
      title ??= e?.sitelinks?.[`${lang()}wiki`]?.title;
    } catch { /* the card simply stays without */ }
  }
  if (title) try { const s = await (await f(SRC.wikipedia.replace("{lang}", lang()) + encodeURIComponent(title.replaceAll(" ", "_")))).json(); if (s.extract) { out.text = s.extract; out.wiki = s.content_urls?.mobile?.page; } } catch { /* same */ }
  return out;
}
