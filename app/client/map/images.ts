// Every picture on the map is drawn here, when the map first asks for it: no sprite sheet. The glyphs are Maki (CC0),
// bundled as path strings by tools/maki.ts.
import type { Map as M } from "maplibre-gl";
import MAKI from "./maki.json";
import { groupOf, POI_GROUPS } from "./style";

const ALIAS: Record<string, string> = {
  fast_food: "fast-food", ice_cream: "ice-cream", beer: "beer", pub: "beer", biergarten: "beer", shop: "shop", grocery: "grocery", supermarket: "grocery", clothing_store: "clothing-store", alcohol_shop: "alcohol-shop", hairdresser: "hairdresser",
  campsite: "campsite", golf: "golf", pitch: "pitch", dog_park: "dog-park", picnic_site: "picnic-site", sports_centre: "fitness-centre", fitness_centre: "fitness-centre", art_gallery: "art-gallery", doctors: "doctor", clinic: "hospital", fire_station: "fire-station",
  lodging: "lodging", hostel: "lodging", hotel: "lodging", spa: "hot-spring", fuel: "fuel", bicycle_rental: "bicycle-share", bicycle_parking: "bicycle", motorcycle_parking: "scooter", charging_station: "charging-station", ferry_terminal: "ferry", car_rental: "car-rental",
  railway: "rail", subway: "rail-metro", tram_stop: "rail-light", place_of_worship: "place-of-worship", town_hall: "town-hall", post: "post", office: "commercial", drinking_water: "drinking-water", toilets: "toilet", recycling: "recycling", atm: "bank", courthouse: "town-hall", community_centre: "town-hall",
  waste_basket: "waste-basket", nightclub: "nightclub", music_venue: "music", jewelry: "jewelry-store", mobile_phone: "mobile-phone", books: "library", artwork: "art-gallery", kindergarten: "playground", telephone: "telephone", attraction: "attraction", butcher: "shop", fountain: "water", parking: "parking", aerialway: "aerialway", landmark: "landmark", station: "rail", halt: "rail", bus_stop: "bus", bus_station: "bus", aerodrome: "airport", subway_entrance: "rail-metro", guest_house: "lodging", alpine_hut: "shelter", wilderness_hut: "shelter", camp_site: "campsite", gallery: "art-gallery", memorial: "monument", church: "religious-christian", cathedral: "religious-christian", peak: "mountain", convenience: "grocery", clothes: "clothing-store", townhall: "town-hall", post_office: "post", university: "college", nature_reserve: "park-alt1", lake: "water",
};
const glyph = (c: string): string => { const m = MAKI as Record<string, string>; return m[ALIAS[c] ?? c] ?? m[c.replaceAll("_", "-")] ?? m.circle; };
export const makiPath = glyph;

const DPR = 3;
function canvas(w: number, h: number): [OffscreenCanvasRenderingContext2D, () => ImageData] {
  const c = new OffscreenCanvas(w * DPR, h * DPR), x = c.getContext("2d")!; x.scale(DPR, DPR);
  return [x, () => x.getImageData(0, 0, c.width, c.height)];
}

function poi(cls: string, night: boolean): ImageData {
  const S = 23, [x, done] = canvas(S, S), g = POI_GROUPS[groupOf(cls)], c = S / 2;
  x.beginPath(); x.arc(c, c, 10.6, 0, 7); x.fillStyle = night ? "#131c28" : "#ffffff"; x.fill();
  x.beginPath(); x.arc(c, c, 9.2, 0, 7); x.fillStyle = night ? g.night : g.color; x.fill();
  x.translate(c - 6, c - 6); x.scale(12 / 15, 12 / 15); x.fillStyle = night ? "#131c28" : "#ffffff"; x.fill(new Path2D(glyph(cls)));
  return done();
}
function stop(kind: string): ImageData {
  const S = 20, [x, done] = canvas(S, S), c = S / 2;
  const [bg, t] = kind === "subway" ? ["#1f5fa8", "U"] : kind === "tram_stop" ? ["#c23b32", "T"] : kind.startsWith("bus") ? ["#1f6b74", "B"] : kind === "halt" || kind === "station" ? ["#2f7d46", "S"] : ["#24548f", ""];
  x.beginPath(); x.roundRect(1, 1, 18, 18, kind === "station" || kind === "halt" ? 9 : 5); x.fillStyle = "#fff"; x.fill();
  x.beginPath(); x.roundRect(2, 2, 16, 16, kind === "station" || kind === "halt" ? 8 : 4); x.fillStyle = bg; x.fill();
  x.fillStyle = "#fff"; x.font = "700 11.5px Barlow, sans-serif"; x.textAlign = "center"; x.textBaseline = "alphabetic";
  if (kind === "station" || kind === "halt") { x.translate(c - 5.5, c - 5.5); x.scale(11 / 15, 11 / 15); x.fill(new Path2D(glyph("rail"))); } else x.fillText(t, c, c + 4.1);
  return done();
}
function shield(kind: string): ImageData {
  const [x, done] = canvas(18, 15);
  x.beginPath(); x.roundRect(.5, .5, 17, 14, 3.5); x.fillStyle = kind === "a" ? "#2a62a8" : "#ffd84d"; x.fill();
  x.beginPath(); x.roundRect(1.4, 1.4, 15.2, 12.2, 2.7); x.strokeStyle = kind === "a" ? "#ffffffcc" : "#2b2410aa"; x.lineWidth = .8; x.stroke();
  return done();
}
function peak(): ImageData { const [x, done] = canvas(10, 9); x.beginPath(); x.moveTo(5, .8); x.lineTo(9.4, 8.4); x.lineTo(.6, 8.4); x.closePath(); x.fillStyle = "#7a5c43"; x.strokeStyle = "#fff"; x.lineWidth = 1.1; x.stroke(); x.fill(); return done(); }
function dot(big: boolean): ImageData { const [x, done] = canvas(10, 10); x.beginPath(); x.arc(5, 5, big ? 4 : 3, 0, 7); x.fillStyle = "#20303b"; x.fill(); x.beginPath(); x.arc(5, 5, big ? 2 : 1.6, 0, 7); x.fillStyle = "#fff"; x.fill(); return done(); }

/** The pin for the chosen place: the shadow violet of the palette, a drop whose point sits on the spot. */
export function pinSvg(color: string): string {
  return `<svg width="36" height="46" viewBox="0 0 36 46" aria-hidden="true"><path d="M18 45C18 45 33 29 33 17A15 15 0 0 0 3 17C3 29 18 45 18 45Z" fill="${color}" stroke="#fff" stroke-width="2.2"/><circle cx="18" cy="17" r="5.4" fill="#fff"/></svg>`;
}

export function installImages(map: M) {
  map.setMissingStyleImageResolver(id => {
    if (!id || map.hasImage(id)) return;
    let d: ImageData | null = null, opt: any = { pixelRatio: DPR };
    if (id.startsWith("poi:")) { const [, c, n] = id.split(":"); d = poi(c, n === "n"); }
    else if (id.startsWith("stop:")) d = stop(id.slice(5));
    else if (id.startsWith("shield:")) { d = shield(id.slice(7)); opt = { pixelRatio: DPR, stretchX: [[6 * DPR, 12 * DPR]], stretchY: [[6 * DPR, 9 * DPR]], content: [3 * DPR, 2 * DPR, 15 * DPR, 13 * DPR] }; }
    else if (id === "peak") d = peak(); else if (id === "dot" || id === "capital") d = dot(id === "capital");
    if (d) map.addImage(id, d, opt);
  });
}
