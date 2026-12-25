// An explicit copy of starred places. No account data, search history or shortcuts.
import { atPoint, type Place } from "./places";
import { t } from "./i18n";
import { savedList } from "./savedCsv";

export const PLACE_BYTES = 2 * 1024 * 1024;
export type Pending = {row: number; name: string};
export type PlaceFile = {places: Place[]; pending: Pending[]};
const invalid = (): never => { throw new Error(t("places.invalid")); };
const limited = (raw: string) => new TextEncoder().encode(raw).length <= PLACE_BYTES ? raw : invalid();
const clean = (x: unknown, length = 512) => typeof x === "string" && x.length <= length && !/[\u0000-\u001f\u007f]/.test(x) ? x : invalid();
const coord = (x: unknown, i: number) => typeof x === "number" && Number.isFinite(x) && Math.abs(x) <= (i % 2 ? 85.051129 : 180);

export function writePlaces(places: Place[]): string {
  const features = places.map(({at,id,name,address,kind,osm,key,value,box}) => ({
    type: "Feature", geometry: { type: "Point", coordinates: at },
    properties: { name, address, imhof: { id, kind, osm, key, value, box } }
  }));
  const raw = limited(JSON.stringify({ type: "FeatureCollection", features }));
  readPlaces(raw); // refuse to export a file this version cannot restore
  return raw;
}

export function readPlaces(raw: string): Place[] {
  const {places, pending} = readGeoJSON(limited(raw));
  return pending.length ? invalid() : places;
}

export function readPlaceFile(raw: string): PlaceFile {
  const text = limited(raw).trim();
  if (text.startsWith("{")) return readGeoJSON(text);
  const places: Place[] = [], pending: Pending[] = [];
  for (const [i, row] of savedList(text).entries()) {
    const name = clean(row.name || t("kind.shared"));
    if (row.at) places.push(namedPin(atPoint(row.at), name));
    else pending.push({row:i+1,name});
  }
  return {places, pending};
}

export function namedPin(place: Place, name: string) {
  const p = atPoint(place.at);
  p.name = clean(name);
  p.kind = t("kind.shared");
  p.address = clean(place.address || p.address, 2048);
  p.id = "g" + p.id + ":" + name;
  return p;
}

// Keep the opt-in behaviour when a named pin is opened again from saved places.
export const isNamedPin = (place: Place) => place.id.startsWith("gp");

function readGeoJSON(raw: string): PlaceFile {
  const data = JSON.parse(raw);
  if (data?.type !== "FeatureCollection" || !Array.isArray(data.features) || data.features.length > 5000) return invalid();
  const places: Place[] = [], pending: Pending[] = [];
  for (const [i, f] of data.features.entries()) {
    const at = f?.geometry?.coordinates, props = f?.properties;
    const name = clean(props?.name ?? props?.title ?? props?.Title ?? props?.location?.name ?? props?.Location?.Name ?? t("kind.shared"));
    const takeout = props?.["Google Maps URL"] !== undefined || props?.google_maps_url !== undefined;
    if (f?.type === "Feature" && takeout && (f.geometry == null || (f.geometry.type === "Point" &&
        Array.isArray(at) && at.length === 2 && at[0] === 0 && at[1] === 0))) {
      pending.push({row:i+1,name});
      continue;
    }
    if (f?.type !== "Feature" || f.geometry?.type !== "Point" || !Array.isArray(at) || at.length !== 2 ||
        !at.every(coord)) return invalid();
    const p = namedPin(atPoint([at[0],at[1]]), name);
    p.address = clean(props?.address ?? props?.Location?.Address ?? props?.location?.address ?? p.address, 2048);
    if (props?.imhof) {
      const { id, kind, osm, key, value, box } = props.imhof;
      if (clean(id,640) !== p.id && !/^(?:[NWR]\d+|[pt][0-9e.,+-]+)$/.test(id)) return invalid();
      p.id = id; p.kind = clean(kind);
      if (osm !== undefined) {
        if (clean(osm,32) !== id || !/^[NWR]\d+$/.test(osm)) return invalid();
        p.osm = osm;
      }
      if (key) p.key = clean(key);
      if (value) p.value = clean(value);
      if (box) {
        if (!Array.isArray(box) || box.length !== 4 || !box.every(coord) ||
            box[0] > box[2] || box[1] > box[3]) return invalid();
        p.box = [box[0],box[1],box[2],box[3]];
      }
    }
    places.push(p);
  }
  return {places, pending};
}

/** Keep original rows on either duplicate IDs or repeated copies of the same named point. */
export function previewPlaces(current: Place[], incoming: Place[]) {
  const ids = new Set<string>(), locations = new Set<string>(), add: Place[] = [];
  function unseen(p: Place) {
    const key = JSON.stringify([p.name.trim(), ...p.at.map(x => x.toFixed(6))]);
    if (ids.has(p.id) || locations.has(key)) return false;
    ids.add(p.id); locations.add(key); return true;
  }
  current.forEach(unseen);
  for (const p of incoming) if (unseen(p)) add.push(p);
  return {add,duplicates:incoming.length - add.length};
}
