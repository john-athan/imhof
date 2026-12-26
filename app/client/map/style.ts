// The map style, built from a palette. Everything painted is here; nothing is painted anywhere else except the route,
// the position and the cast shadows, which are data and sit in their own layers (overlay ids start with "x-").
import type { StyleSpecification, LayerSpecification } from "maplibre-gl";
import { MOON, type Palette } from "../../shared/light";
import { CARRIED, DEEPEST, type Name } from "../../shared/moon";
import { SRC } from "../../shared/sources";
import { lang, nameKeys } from "../../shared/i18n";

export type Base = "karte" | "luftbild" | "gelaende";
export type StyleOptions = { p: Palette; base: Base; transit: boolean; night: boolean; tiles: string; terrain: boolean; exaggeration: number; snow?: number; sun?: number }; // sun: 0 to 1, how much of the light comes straight from the sun and not from the clouds

const F = { text: "Imhof Text", semi: "Imhof Semi", bold: "Imhof Bold", cond: "Imhof Cond", serif: "Imhof Serif" };
const LATIN = ["U+20-24F", "U+1E00-1EFF", "U+2010-2027", "U+2030-205E", "U+20AC"];
const faces = (base: string) => Object.fromEntries(([["text", "Barlow-500"], ["semi", "Barlow-600"], ["bold", "Barlow-700"], ["cond", "BarlowSemiCondensed-600"], ["serif", "SourceSerif4-500i"]] as const)
  .map(([k, f]) => [F[k], [{ url: `${base}/fonts/${f}.ttf`, "unicode-range": LATIN }]]));

const NAME: any = ["coalesce", ...nameKeys().map(k => ["get", k])];
const STOP: any = ["let", "n", NAME, ["case", ["==", ["slice", ["var", "n"], 0, 10], "U-Bahnhof "], ["slice", ["var", "n"], 10], ["var", "n"]]];
const z = (...s: (number | any)[]): any => ["interpolate", ["linear"], ["zoom"], ...s];
const ze = (b: number, ...s: (number | any)[]): any => ["interpolate", ["exponential", b], ["zoom"], ...s];
const cls = (...c: string[]): any => ["match", ["get", "class"], c, true, false];
const not = (...c: string[]): any => ["match", ["get", "class"], c, false, true];

/** What each kind of place is called on the map: its badge colour. Grouped by what people look for. */
export const POI_GROUPS: Record<string, { color: string; night: string; classes: string[] }> = {
  essen: { color: "#d9702a", night: "#e58b4c", classes: ["restaurant", "fast_food", "cafe", "bar", "beer", "ice_cream", "bakery", "food_court", "pub", "biergarten"] },
  laden: { color: "#c9902a", night: "#d9a950", classes: ["shop", "grocery", "clothing_store", "alcohol_shop", "gift", "laundry", "hairdresser", "music", "supermarket", "jewelry", "optician", "furniture", "hardware", "mobile_phone", "books", "butcher", "florist", "convenience", "clothes", "shoes", "chemist", "kiosk", "mall", "department_store", "beverages", "doityourself"] },
  natur: { color: "#3f8f4f", night: "#62b072", classes: ["park", "garden", "zoo", "campsite", "golf", "pitch", "playground", "picnic_site", "dog_park", "swimming", "stadium", "soccer", "tennis", "sports_centre", "fitness_centre", "nature_reserve", "peak", "lake", "water", "beach", "camp_site"] },
  kultur: { color: "#a34d92", night: "#c578b5", classes: ["museum", "theatre", "cinema", "art_gallery", "attraction", "castle", "monument", "library", "music_venue", "nightclub", "landmark", "historic", "viewpoint", "artwork", "aquarium", "casino", "gallery", "memorial", "church", "cathedral", "ruins"] },
  gesund: { color: "#c94b4b", night: "#e07676", classes: ["hospital", "pharmacy", "doctors", "dentist", "veterinary", "clinic", "fire_station", "police"] },
  bleibe: { color: "#6a62c9", night: "#9a93ea", classes: ["lodging", "hostel", "hotel", "spa", "guest_house", "alpine_hut", "wilderness_hut", "apartment"] },
  weg: { color: "#3f78b5", night: "#6a9fda", classes: ["fuel", "parking", "bicycle_rental", "car", "charging_station", "ferry_terminal", "harbor", "aerialway", "bicycle", "motorcycle_parking", "bicycle_parking", "car_rental", "taxi"] },
  bahn: { color: "#2f5f9e", night: "#6a97d6", classes: ["bus", "railway", "rail", "airport", "subway", "tram_stop", "station", "halt", "bus_stop", "bus_station", "aerodrome", "subway_entrance", "platform"] },
  amt: { color: "#6f7c86", night: "#93a2ae", classes: ["school", "college", "kindergarten", "town_hall", "post", "bank", "place_of_worship", "cemetery", "information", "office", "toilets", "drinking_water", "recycling", "atm", "telephone", "prison", "courthouse", "embassy", "community_centre", "waste_basket", "bbq", "shelter", "fountain"] },
};
const GROUP_OF = Object.fromEntries(Object.entries(POI_GROUPS).flatMap(([g, v]) => v.classes.map(c => [c, g])));
export const groupOf = (c: string) => GROUP_OF[c] ?? "amt";
const poiColor = (night: boolean): any => ["match", ["get", "class"], ...Object.values(POI_GROUPS).flatMap(g => [g.classes, night ? g.night : g.color]), night ? "#a9b7c2" : "#5f6c76"];
const QUIET = ["office", "waste_basket", "bicycle_parking", "motorcycle_parking", "recycling", "telephone", "toilets", "drinking_water", "atm", "bbq", "parking", "bus", "rail", "railway", "subway", "tram_stop", "gate", "lift_gate", "bollard", "cycle_barrier", "sally_port", "toll_booth", "stile", "border_control", "pitch", "playground", "information", "shelter", "dog_park", "fountain", "artwork", "picnic_site"];

export function buildStyle(o: StyleOptions): StyleSpecification {
  const { p, night } = o, air = o.base === "luftbild", relief = o.base === "gelaende";
  const L: LayerSpecification[] = [];
  const add = (l: any) => L.push(l);
  const V = (id: string, type: string, layer: string, rest: any) => add({ id, type, source: "omt", "source-layer": layer, ...rest });

  add({ id: "ground", type: "background", paint: { "background-color": p.ground } });

  // land
  V("cover", "fill", "landcover", { paint: {
    "fill-antialias": false,
    "fill-color": ["match", ["get", "class"], "wood", p.wood, "grass", p.grass, "farmland", p.farm, "ice", p.ice, "sand", p.sand, "rock", p.rock, "wetland", p.wetland, p.grass],
    "fill-opacity": ["match", ["get", "class"], "ice", .9, "rock", .8, "farmland", .7, .92] } });
  V("use", "fill", "landuse", { minzoom: 5, filter: cls("residential", "suburb", "neighbourhood", "commercial", "industrial", "retail", "school", "university", "college", "kindergarten", "hospital", "cemetery", "pitch", "track", "stadium", "playground", "quarter", "zoo", "theme_park", "military", "railway", "quarry"), paint: {
    "fill-color": ["match", ["get", "class"], ["school", "university", "college", "kindergarten"], p.campus, "hospital", p.hospital, ["retail", "commercial"], p.campus, ["cemetery", "zoo", "theme_park", "playground"], p.park, ["pitch", "track", "stadium"], p.pitch, "quarry", p.rock, p.built],
    "fill-opacity": z(14, ["match", ["get", "class"], ["pitch", "track", "stadium", "playground", "cemetery"], 1, .85], 15.5, ["match", ["get", "class"], ["pitch", "track", "stadium", "playground", "cemetery"], 1, .4]) } });
  V("park", "fill", "park", { minzoom: 8, filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": p.park, "fill-opacity": z(8, .12, 12, .16) } });
  V("parkedge", "line", "park", { minzoom: 9, filter: ["==", ["geometry-type"], "Polygon"], paint: { "line-color": p.parkInk, "line-opacity": .22, "line-width": z(9, 1, 14, 3) } });

  // white above the snow line, under the light of the relief, so that a snowfield keeps its form
  function snow(strength: number) {
    if (o.snow === undefined || o.snow === Infinity) return;
    const a = (v: number) => (night ? "#b9c8de" : "#fbfdff") + Math.round(v * strength * 255).toString(16).padStart(2, "0"), e = o.snow;
    add({ id: "snow", type: "color-relief", source: "dem", paint: { "color-relief-opacity": z(8, 0, 9.5, 1), "color-relief-color": ["interpolate", ["linear"], ["elevation"], ...(e === -Infinity ? [-500, a(.9), 9000, a(1)] : [e - 6, a(0), e + 14, a(.72), e + 320, a(1)])] } });
  }

  // relief: the hypsometric tint first, then the light from the northwest (Imhof never moved it: a relief lit from the
  // south flips into its negative)
  if (o.terrain) {
    add({ id: "tint", type: "color-relief", source: "dem", maxzoom: 14, paint: {
      "color-relief-opacity": z(2, night ? .5 : .92, 5, night ? .4 : .74, 9, night ? .2 : relief ? .6 : .3, 13, relief ? .38 : 0),
      "color-relief-color": ["interpolate", ["linear"], ["elevation"],
        -20, night ? "#1b2a38" : "#b4d3ac", 150, night ? "#1c2c39" : "#c3dcae", 450, night ? "#202f3b" : "#dde6b9", 900, night ? "#28343f" : "#efe0b0", 1600, night ? "#313d49" : "#e6c99f", 2400, night ? "#3d4a59" : "#dcc7bb", 3200, night ? "#52627a" : "#efeef2", 4600, night ? "#6a7f97" : "#ffffff"] } });
    if (!air) snow(night ? .5 : .94);
    const [s1, s2, h1, h2] = p.relief, a = (c: string, v: number) => c + Math.round(v * 255).toString(16).padStart(2, "0");
    const k = (air ? .35 : relief ? 1.15 : 1) * (.72 + .28 * (o.sun ?? 1)); // under a closed sky the relief goes softer, but it must stay readable
    add({ id: "relief", type: "hillshade", source: "dem", layout: { visibility: air ? "none" : "visible" }, paint: {
      "hillshade-method": "multidirectional", "hillshade-illumination-anchor": "map",
      "hillshade-illumination-direction": [315, 268, 2],
      "hillshade-illumination-altitude": [38, 28, 30],
      "hillshade-highlight-color": [a(h1, night ? .30 : .74 * Math.min(k, 1)), a(h2, night ? .10 : .20), a(h2, night ? .08 : .16)],
      "hillshade-shadow-color": [a(s1, night ? .62 : .58 * Math.min(k, 1.1)), a(s2, night ? .26 : .22), a(s2, night ? .2 : .14)],
      "hillshade-exaggeration": z(2, .42, 8, relief ? .64 : .54, 11, relief ? .62 : .46, 13, relief ? .52 : .28, 16, relief ? .4 : .12) } });
  }

  // water over the relief: a lake is level
  V("waterway", "line", "waterway", { minzoom: 8, filter: ["!=", ["get", "brunnel"], "tunnel"], layout: { "line-cap": "round", "line-join": "round" }, paint: {
    "line-color": p.waterLine, "line-width": ze(1.4, 8, ["match", ["get", "class"], "river", .8, .1], 13, ["match", ["get", "class"], "river", 2.2, .8], 18, ["match", ["get", "class"], "river", 12, 4]) } });
  V("water", "fill", "water", { filter: ["!=", ["get", "brunnel"], "tunnel"], paint: { "fill-color": ["interpolate-lab", ["linear"], ["zoom"], 1, p.waterLine, 9, p.water] } });
  V("waterrim", "line", "water", { minzoom: 10, filter: ["all", ["!=", ["get", "brunnel"], "tunnel"], ["!=", ["get", "class"], "swimming_pool"]], paint: { "line-color": p.waterLine, "line-opacity": .75, "line-width": z(10, .5, 16, 1.6) } });
  V("aero", "fill", "aeroway", { minzoom: 11, filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": p.built } });
  V("runway", "line", "aeroway", { minzoom: 10, filter: cls("runway", "taxiway"), paint: { "line-color": p.block, "line-width": ze(1.5, 10, ["match", ["get", "class"], "runway", 1, .4], 17, ["match", ["get", "class"], "runway", 60, 16]) } });

  if (air) {
    add({ id: "sat", type: "raster", source: "sat", paint: { "raster-fade-duration": 200, "raster-brightness-max": night ? .62 : 1, "raster-saturation": .08 } });
    add({ id: "aerial", type: "raster", source: "aerial", minzoom: 11, paint: { "raster-fade-duration": 200, "raster-brightness-max": night ? .62 : 1, "raster-opacity": z(11, 0, 12, 1) } });
  }
  if (air) snow(.76);
  if (relief) {
    V2("contour", p.contour, .5);
    add({ id: "contourlabel", type: "symbol", source: "contours", "source-layer": "c", minzoom: 13, filter: ["==", ["get", "i"], 1], layout: { "symbol-placement": "line", "text-field": ["to-string", ["get", "e"]], "text-font": [F.cond], "text-size": 10, "symbol-spacing": 260, "text-padding": 30 }, paint: { "text-color": p.contourInk, "text-halo-color": p.halo, "text-halo-width": 1.2 } });
  }
  function V2(id: string, color: string, w: number) {
    add({ id, type: "line", source: "contours", "source-layer": "c", minzoom: 11, layout: { "line-join": "round" }, paint: { "line-color": color, "line-opacity": ["interpolate", ["linear"], ["zoom"], 11, .25, 14, .5], "line-width": ["match", ["get", "i"], 1, w * 2.2, w] } });
  }

  // boundaries
  const border = { "line-color": p.border, "line-opacity": z(2, .5, 8, .75) };
  V("state", "line", "boundary", { minzoom: 4, filter: ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]], paint: { ...border, "line-opacity": .35, "line-dasharray": [2, 3], "line-width": z(4, .5, 12, 1.4) } });
  V("countryglow", "line", "boundary", { minzoom: 4, filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], layout: { "line-join": "round" }, paint: { "line-color": p.border, "line-opacity": .13, "line-width": z(4, 3, 10, 9) } });
  V("country", "line", "boundary", { filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], layout: { "line-join": "round" }, paint: { ...border, "line-width": z(2, .5, 6, 1, 12, 2) } });

  // roads: one pass each for tunnels, the surface, and bridges
  const CLASSES = ["service", "minor", "tertiary", "secondary", "primary", "trunk", "motorway"];
  const W: Record<string, number[]> = { // width at z5, z10, z14, z18
    motorway: [.7, 2.6, 7, 30], trunk: [.5, 2, 6, 26], primary: [.2, 1.5, 5.2, 24], secondary: [0, 1, 4.4, 21], tertiary: [0, .7, 3.6, 18], minor: [0, 0, 2.2, 14], service: [0, 0, .9, 7] };
  const width = (extra: number): any => ze(1.55, ...[5, 10, 14, 18].flatMap((zoom, i) => [zoom, ["*", ["match", ["get", "ramp"], 1, .6, 1], ["match", ["get", "class"], ...CLASSES.flatMap(c => [c, W[c][i] ? W[c][i] + extra * [.6, 1, 1.4, 2.4][i] : 0]), 0]]]));
  const fill: any = ["match", ["get", "class"], "motorway", p.motorway, ["trunk", "primary"], p.primary, ["secondary", "tertiary"], p.road, p.street];
  const casing: any = ["match", ["get", "class"], "motorway", p.motorwayCase, ["trunk", "primary"], p.primaryCase, p.roadCase];
  const key: any = ["match", ["get", "class"], ...CLASSES.flatMap((c, i) => [c, i]), 0];
  const passes: [string, any][] = [["tunnel", ["==", ["get", "brunnel"], "tunnel"]], ["road", ["match", ["get", "brunnel"], ["tunnel", "bridge"], false, true]], ["bridge", ["==", ["get", "brunnel"], "bridge"]]];
  const line = ["==", ["geometry-type"], "LineString"];
  V("plaza", "fill", "transportation", { minzoom: 13, filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": p.road, "fill-opacity": air ? 0 : .55 } });
  for (const [name, f] of passes) {
    const tun = name === "tunnel", cap = name === "bridge" ? "butt" : "round";
    // where a minor road first appears it fades in instead of popping
    const fade: any = z(12, ["match", ["get", "class"], ["minor", "service"], 0, 1], 13.2, ["match", ["get", "class"], "service", 0, 1], 14.5, 1);
    V(`${name}-path`, "line", "transportation", { minzoom: 13, filter: ["all", f, line, cls("path", "pedestrian", "track")], layout: { "line-join": "round", "line-cap": "round" }, paint: {
      "line-color": ["match", ["get", "subclass"], ["pedestrian"], p.road, relief ? "#c2512f" : p.path], "line-opacity": tun ? .15 : z(13, 0, 14.5, ["match", ["get", "subclass"], "pedestrian", .9, air ? .6 : relief ? .9 : .5]),
      "line-width": ze(1.4, 13, ["match", ["get", "subclass"], "pedestrian", .8, .6], 18, ["match", ["get", "subclass"], "pedestrian", 9, 2.6]),
      "line-dasharray": ["match", ["get", "subclass"], "pedestrian", ["literal", [1, 0]], ["literal", [1.4, 1.7]]] } });
    V(`${name}-case`, "line", "transportation", { minzoom: 5, filter: ["all", f, line, cls(...CLASSES)], layout: { "line-cap": cap, "line-join": "round", "line-sort-key": key }, paint: {
      "line-color": casing, "line-width": width(1), "line-opacity": air ? 0 : tun ? .5 : fade, ...(tun ? { "line-dasharray": [.6, .4] } : {}) } });
    V(`${name}-fill`, "line", "transportation", { minzoom: 5, filter: ["all", f, line, cls(...CLASSES)], layout: { "line-cap": cap, "line-join": "round", "line-sort-key": key }, paint: {
      "line-color": tun ? p.tunnel : fill, "line-width": width(0), "line-opacity": air && !tun ? z(12, ["match", ["get", "class"], ["minor", "service"], 0, .6], 14.5, ["match", ["get", "class"], ["minor", "service"], .22, .42]) : fade } });
    V(`${name}-rail`, "line", "transportation", { minzoom: 9, filter: ["all", f, line, cls("rail", "transit")], paint: {
      "line-color": o.transit ? "#c8453b" : p.rail, "line-opacity": tun ? (o.transit ? .6 : .25) : z(9, .5, 13, 1), "line-width": ze(1.3, 9, ["match", ["get", "service"], ["yard", "siding", "spur", "crossover"], 0, o.transit ? 1.2 : .6], 14, ["match", ["get", "service"], ["yard", "siding", "spur", "crossover"], .4, o.transit ? 2.4 : 1.2], 18, o.transit ? 4 : 2.6), ...(tun ? { "line-dasharray": [2, 1.5] } : {}) } });
    if (!tun) V(`${name}-ties`, "line", "transportation", { minzoom: 14.5, filter: ["all", f, line, cls("rail")], paint: { "line-color": p.rail, "line-width": z(14.5, 3, 18, 8), "line-dasharray": [.12, 2.2], "line-opacity": air ? 0 : .8 } });
  }
  V("lift", "line", "transportation", { minzoom: 11, filter: cls("aerialway", "cable_car", "gondola", "chair_lift"), paint: { "line-color": p.peakInk, "line-width": 1.1, "line-dasharray": [6, 1.5] } });
  V("ferry", "line", "transportation", { minzoom: 7, filter: cls("ferry"), paint: { "line-color": p.waterInk, "line-opacity": .5, "line-dasharray": [3, 3], "line-width": 1 } });

  // the snow line itself, over roads and woods
  const drawn = o.snow !== undefined && Number.isFinite(o.snow), ice = night ? "#a9c4ff" : "#2f5fd0", rim = night ? "#0f1826" : "#ffffff";
  if (drawn) {
    const L2 = (id: string, paint: any) => add({ id, type: "line", source: "snowline", "source-layer": "c", minzoom: 8.5, layout: { "line-join": "round", "line-cap": "round" }, paint });
    L2("snowline-case", { "line-color": rim, "line-opacity": .85, "line-width": z(8.5, 1.6, 12, 4.4, 16, 6) }); L2("snowline", { "line-color": ice, "line-width": z(8.5, .7, 12, 2.1, 16, 3) });
  }

  // the route (data from client/map/controller.ts): under the buildings, over every road
  const R = (id: string, kinds: string[], paint: any, extra: any = {}) => add({ id, type: "line", source: "x-route", filter: ["match", ["get", "kind"], kinds, true, false], layout: { "line-cap": "round", "line-join": "round", ...extra }, paint });
  const rw = (k: number) => ze(1.4, 6, 3 * k, 12, 5 * k, 16, 9 * k, 19, 18 * k);
  R("x-alt-case", ["alt"], { "line-color": p.routeAltCase, "line-width": rw(1.1) });
  R("x-alt", ["alt"], { "line-color": p.routeAlt, "line-width": rw(.78) });
  R("x-main-case", ["main"], { "line-color": p.routeCase, "line-width": rw(1.35) });
  R("x-main", ["main"], { "line-color": ["coalesce", ["get", "color"], p.route], "line-width": rw(1) });
  R("x-leg-case", ["leg"], { "line-color": night ? "#131c28" : "#ffffff", "line-width": rw(1.3) });
  R("x-leg", ["leg"], { "line-color": ["coalesce", ["get", "color"], p.route], "line-width": rw(.95) });
  R("x-done", ["done"], { "line-color": p.routeAlt, "line-width": rw(1) });
  R("x-walk", ["walk"], { "line-color": p.route, "line-width": rw(.75), "line-dasharray": [.01, 1.7] });
  add({ id: "x-acc", type: "fill", source: "x-acc", paint: { "fill-color": p.route, "fill-opacity": .1 } });

  // buildings: flat first, rising out of the ground as you come closer, so the change of state is not a pop
  V("block", "fill", "building", { minzoom: 13, maxzoom: 15.2, paint: { "fill-color": p.block, "fill-outline-color": p.buildingEdge, "fill-opacity": air ? 0 : z(13, 0, 14, 1) } });
  add({ id: "x-shadow", type: "fill-extrusion", source: "x-shadow", minzoom: 14.6, paint: { "fill-extrusion-color": p.castShadow, "fill-extrusion-height": .25, "fill-extrusion-base": 0, "fill-extrusion-vertical-gradient": false, "fill-extrusion-opacity": 0 } });
  V("house", "fill-extrusion", "building", { minzoom: 14.6, filter: ["!", ["has", "hide_3d"]], paint: {
    "fill-extrusion-color": ["case", ["all", ["has", "colour"], !night], ["interpolate-lab", ["linear"], .1, 0, p.building, 1, ["to-color", ["get", "colour"], p.building]], ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 6], 0, p.building, 120, p.buildingEdge]],
    "fill-extrusion-height": z(14.6, 0, 15.4, ["coalesce", ["get", "render_height"], 6]), "fill-extrusion-base": z(14.6, 0, 15.4, ["coalesce", ["get", "render_min_height"], 0]),
    "fill-extrusion-opacity": air ? 0 : 1, "fill-extrusion-vertical-gradient": true } });

  // labels, least important first
  const halo = { "text-halo-color": p.halo, "text-halo-width": 1.5, "text-halo-blur": .4 };
  const sym = (id: string, layer: string, rest: any) => V(id, "symbol", layer, rest);
  sym("waterwayname", "waterway", { minzoom: 12, layout: { "symbol-placement": "line", "text-field": NAME, "text-font": [F.serif], "text-size": z(12, 11, 18, 15), "text-letter-spacing": .12, "symbol-spacing": 420 }, paint: { "text-color": p.waterInk, "text-halo-color": p.halo, "text-halo-width": 1 } });
  sym("waterline", "water_name", { filter: ["==", ["geometry-type"], "LineString"], layout: { "symbol-placement": "line", "text-field": NAME, "text-font": [F.serif], "text-size": z(8, 12, 14, 17), "text-letter-spacing": .18, "text-max-angle": 30 }, paint: { "text-color": p.waterInk } });
  sym("waterpoint", "water_name", { filter: ["==", ["geometry-type"], "Point"], layout: { "text-field": NAME, "text-font": [F.serif], "text-size": z(1, 11, 4, 14, 10, 13, 15, 16), "text-letter-spacing": .15, "text-max-width": 6 }, paint: { "text-color": p.waterInk, "text-opacity": .9 } });

  sym("street", "transportation_name", { minzoom: 13.5, filter: cls("minor", "service", "track", "path", "pedestrian"), layout: { "symbol-placement": "line", "text-field": NAME, "text-font": [F.text], "text-size": z(13.5, 10.5, 18, 14), "symbol-spacing": 320, "text-letter-spacing": .01, "text-padding": 6 }, paint: { "text-color": p.soft, ...halo } });
  sym("avenue", "transportation_name", { minzoom: 12, filter: cls("primary", "secondary", "tertiary", "trunk"), layout: { "symbol-placement": "line", "text-field": NAME, "text-font": [F.text], "text-size": z(12, 10.5, 18, 15.5), "symbol-spacing": 380 }, paint: { "text-color": p.ink, ...halo } });
  const shield = (id: string, classes: string[], image: string, color: string, min: number) => sym(id, "transportation_name", { minzoom: min, filter: ["all", cls(...classes), ["has", "ref"], ["<=", ["get", "ref_length"], 6]], layout: {
    "symbol-placement": ["step", ["zoom"], "point", 11, "line"], "text-field": ["get", "ref"], "text-font": [F.cond], "text-size": 10.5, "icon-image": image, "icon-text-fit": "both", "icon-text-fit-padding": [1, 4, 1.5, 4], "symbol-spacing": 420, "text-rotation-alignment": "viewport", "icon-rotation-alignment": "viewport", "text-padding": 24 }, paint: { "text-color": color } });
  shield("shield-b", ["trunk", "primary"], "shield:b", "#2b2410", 9);
  shield("shield-a", ["motorway"], "shield:a", "#ffffff", 6.5);

  sym("house-no", "housenumber", { minzoom: 17.2, layout: { "text-field": ["get", "housenumber"], "text-font": [F.cond], "text-size": 10.5, "text-padding": 3 }, paint: { "text-color": p.soft, "text-halo-color": p.halo, "text-halo-width": 1 } });
  sym("parkname", "park", { minzoom: 7.5, filter: ["all", ["==", ["geometry-type"], "Point"], ["has", "name"], ["any", cls("national_park"), ["all", ["<=", ["get", "rank"], 1], [">=", ["zoom"], 11], cls("nature_reserve", "public_park")]]], layout: { "text-field": NAME, "text-font": [F.serif], "text-size": z(9, 11, 15, 14), "text-max-width": 7, "text-padding": 12 }, paint: { "text-color": p.parkInk, ...halo } });
  sym("peak", "mountain_peak", { minzoom: 8, filter: ["all", ["has", "name"], cls("peak", "volcano", "saddle", "ridge")], layout: { "icon-image": ["match", ["get", "class"], "saddle", "", "peak"], "icon-size": z(8, .7, 14, 1), "text-field": ["format", NAME, {}, ["case", ["has", "ele"], ["concat", "\n", ["to-string", ["get", "ele"]]], ""], { "font-scale": .86, "text-font": ["literal", [F.cond]] }], "text-font": [F.serif], "text-size": z(8, 10.5, 14, 13.5), "text-anchor": "top", "text-offset": [0, .5], "text-max-width": 8, "symbol-sort-key": ["coalesce", ["get", "rank"], 9], "text-optional": false, "text-padding": 4 }, paint: { "text-color": p.peakInk, ...halo } });

  // places to go: badges by rank, the quiet ones only close up
  const badge: any = ["concat", "poi:", ["get", "class"], night ? ":n" : ":d"];
  const poi = (id: string, min: number, filter: any, size: any, rest: any = {}) => sym(id, "poi", { minzoom: min, filter, layout: { "icon-image": badge, "icon-size": size, "text-field": NAME, "text-font": [F.semi], "text-size": z(14, 11, 18, 13), "text-variable-anchor-offset": ["top", [0, .95], "left", [1.05, 0], "right", [-1.05, 0]], "text-justify": "auto", "text-max-width": 8, "text-optional": true, "symbol-sort-key": ["get", "rank"], "icon-padding": 3, "text-padding": 3, ...rest }, paint: { "text-color": poiColor(night), ...halo } });
  const loud = ["all", ["==", ["geometry-type"], "Point"], not(...QUIET), ["has", "name"]];
  poi("poi-3", 17.5, ["all", ["==", ["geometry-type"], "Point"], cls(...QUIET.filter(c => !["bus", "rail", "railway", "subway", "tram_stop"].includes(c)))], z(17, .7, 19, .9), { "text-size": 11 });
  poi("poi-2", 16.9, [...loud, [">=", ["get", "rank"], 12]], z(16.9, .8, 18, 1));
  poi("poi-1", 15.7, [...loud, [">=", ["get", "rank"], 4], ["<", ["get", "rank"], 12]], z(15, .85, 18, 1.05));
  poi("poi-0", 13.8, [...loud, ["<", ["get", "rank"], 4]], z(13.6, .85, 18, 1.1));
  sym("stop", "poi", { minzoom: 12.5, filter: ["all", cls("railway", "rail", "subway", "bus", "tram_stop"), ["has", "name"], ["any", ["match", ["get", "subclass"], ["station", "subway", "halt"], true, false], ["all", [">=", ["zoom"], 15.5], ["match", ["get", "subclass"], ["tram_stop", "bus_stop", "bus_station", "stop_position"], true, false]]]], layout: {
    "icon-image": ["concat", "stop:", ["coalesce", ["get", "subclass"], "station"]], "icon-size": z(12.5, .72, 17, 1), "text-field": STOP, "text-font": [F.semi], "text-size": z(13, 10.5, 18, 13), "text-variable-anchor-offset": ["top", [0, .95], "left", [1.1, 0], "right", [-1.1, 0]], "text-justify": "auto", "text-max-width": 8, "text-optional": true, "symbol-sort-key": ["match", ["get", "subclass"], "station", 0, "subway", 1, "halt", 2, 5] }, paint: { "text-color": night ? "#8fb6ec" : "#24548f", ...halo } });
  sym("airport", "aerodrome_label", { minzoom: 8, filter: ["has", "iata"], layout: { "icon-image": night ? "poi:airport:n" : "poi:airport:d", "text-field": ["step", ["zoom"], ["get", "iata"], 11, NAME], "text-font": [F.semi], "text-size": 12, "text-anchor": "top", "text-offset": [0, .95], "text-max-width": 8 }, paint: { "text-color": night ? "#8fb6ec" : "#24548f", ...halo } });

  const place = (id: string, classes: string[], min: number, max: number, font: string, size: any, extra: any = {}, paint: any = {}) => sym(id, "place", { minzoom: min, maxzoom: max, filter: cls(...classes), layout: { "text-field": NAME, "text-font": [font], "text-size": size, "text-max-width": 8, "symbol-sort-key": ["get", "rank"], "text-padding": 4, ...extra }, paint: { "text-color": p.ink, ...halo, ...paint } });
  place("hamlet", ["hamlet", "isolated_dwelling", "island", "islet"], 12.5, 18, F.text, z(12, 11, 16, 14), {}, { "text-color": p.soft });
  place("suburb", ["suburb", "quarter", "neighbourhood"], 11, 16.5, F.semi, z(11, 10.5, 15, 14.5), { "text-letter-spacing": .06, "text-max-width": 7 }, { "text-color": p.soft });
  place("village", ["village"], 10, 16, F.text, z(10, 11, 15, 17));
  place("town", ["town"], 7, 15, F.semi, z(7, 11, 13, 19));
  place("stateName", ["state", "province"], 5, 8, F.semi, z(5, 10.5, 8, 14), { "text-letter-spacing": .14, "text-max-width": 7 }, { "text-color": p.border, "text-opacity": .85 });
  const city = (id: string, min: number, filter: any, size: any) => sym(id, "place", { minzoom: min, maxzoom: 14.5, filter: ["all", ["==", ["get", "class"], "city"], filter], layout: { "text-field": NAME, "text-font": [F.bold], "text-size": size, "text-max-width": 8, "symbol-sort-key": ["get", "rank"], "icon-image": ["step", ["zoom"], ["match", ["get", "capital"], 2, "capital", "dot"], 8, ""], "text-variable-anchor-offset": ["step", ["zoom"], ["literal", ["bottom", [0, -.35], "top", [0, .35], "left", [.5, 0], "right", [-.5, 0]]], 8, ["literal", ["center", [0, 0]]]], "text-justify": "auto" }, paint: { "text-color": p.ink, ...halo } });
  city("city-3", 6.2, [">", ["get", "rank"], 7], z(6, 11.5, 12, 22));
  city("city-2", 4.6, ["all", [">", ["get", "rank"], 4], ["<=", ["get", "rank"], 7]], z(5, 11.5, 12, 25));
  city("city-1", 3, ["<=", ["get", "rank"], 4], z(3, 11, 6, 14, 12, 28));
  place("country3", ["country"], 3, 8, F.bold, z(3, 10, 7, 17), { "text-letter-spacing": .08, "text-max-width": 6 }, { "text-color": p.border });
  (L.find(l => l.id === "country3") as any).filter = ["all", ["==", ["get", "class"], "country"], [">=", ["zoom"], ["match", ["get", "rank"], 1, 1, 2, 2, 3, 3, 4, 4, 5]]];
  (L.find(l => l.id === "country3") as any).minzoom = 1;

  // last, so that no other name takes its place
  if (drawn) add({ id: "snowlinelabel", type: "symbol", source: "snowline", "source-layer": "c", minzoom: 10, layout: { "symbol-placement": "line", "text-field": `❄ ${o.snow!.toLocaleString(lang() === "de" ? "de-DE" : "en-US")} m`, "text-font": [F.semi], "text-size": 12.5, "symbol-spacing": 300, "text-max-angle": 75, "text-padding": 4 }, paint: { "text-color": ice, "text-halo-color": rim, "text-halo-width": 2 } });

  const sources: any = {
    omt: { type: "vector", tiles: [o.tiles], minzoom: 0, maxzoom: 14, attribution: "© OpenStreetMap" },
    dem: { type: "raster-dem", tiles: [`c://${SRC.dem}`], tileSize: 512, maxzoom: 14, encoding: "terrarium" },
    "x-route": { type: "geojson", data: { type: "FeatureCollection", features: [] } },
    "x-acc": { type: "geojson", data: { type: "FeatureCollection", features: [] } },
    "x-shadow": { type: "geojson", data: { type: "FeatureCollection", features: [] } },
  };
  sources.ground = { type: "raster-dem", tiles: [`c://${SRC.dem}`], tileSize: 512, maxzoom: 12, encoding: "terrarium" };
  if (air) {
    sources.sat = { type: "raster", tiles: [SRC.satellite], tileSize: 256, maxzoom: 13 };
    sources.aerial = { type: "raster", tiles: [SRC.aerialBayern], tileSize: 256, minzoom: 11, maxzoom: 19, bounds: [8.9, 47.2, 13.9, 50.6] };
  }
  if (drawn) sources.snowline = { type: "vector", tiles: [`contour://${o.snow}/{z}/{x}/{y}`], minzoom: 8, maxzoom: 13 };
  if (relief) sources.contours = { type: "vector", tiles: ["contour://{z}/{x}/{y}"], minzoom: 11, maxzoom: 14 };
  return {
    version: 8, name: "Imhof", sources, layers: L,
    "font-faces": faces(location.origin), projection: { type: "globe" },
    sky: { "sky-color": p.sky, "horizon-color": p.horizon, "fog-color": p.fog, "fog-ground-blend": .62, "horizon-fog-blend": .7, "sky-horizon-blend": .75, "atmosphere-blend": z(0, .9, 5, .75, 8, 0) },
    light: { anchor: "map", position: [1.4, 315, 42], color: p.lamp, intensity: p.lampIntensity * (.35 + .65 * (o.sun ?? 1)) },
    ...(o.exaggeration ? { terrain: { source: "ground", exaggeration: o.exaggeration } } : {}),
  } as any;
}

/** The Moon: its picture and its names, the large ones first. Seas in italics, as water is on the Earth. */
export function moonStyle(names: Name[]): StyleSpecification {
  const kind = (...k: string[]): any => ["match", ["get", "kind"], k, true, false], paint = (c: string) => ({ "text-color": c, "text-halo-color": MOON.halo + "cc", "text-halo-width": 1.4, "text-halo-blur": .6 });
  const name = (id: string, filter: any, layout: any, colour: string, min = 0): any => ({ id, type: "symbol", source: "names", minzoom: min, filter, layout: { "text-field": ["get", "name"], "text-max-width": 7, "text-padding": 6, "symbol-sort-key": ["-", 0, ["get", "km"]], ...layout }, paint: paint(colour) });
  const from = (...s: number[]): any => [">=", ["get", "km"], ["step", ["zoom"], ...s]]; // the smallest that is named at a zoom, in km
  return {
    version: 8, name: "Moon", projection: { type: "globe" }, "font-faces": faces(location.origin), sky: { "atmosphere-blend": 0 },
    sources: {
      carried: { type: "raster", tiles: [`${location.origin}/moon/{z}/{x}/{y}.webp`], tileSize: 256, maxzoom: CARRIED },
      fine: { type: "raster", tiles: ["moon://{z}/{x}/{y}"], tileSize: 384, minzoom: CARRIED + 1, maxzoom: DEEPEST },
      names: { type: "geojson", data: { type: "FeatureCollection", features: names.map(([name, lng, lat, km, kind]) => ({ type: "Feature", properties: { name, km, kind }, geometry: { type: "Point", coordinates: [lng, lat] } })) } },
    },
    layers: [
      { id: "carried", type: "raster", source: "carried", paint: { "raster-fade-duration": 0 } },
      { id: "fine", type: "raster", source: "fine", minzoom: CARRIED, paint: { "raster-fade-duration": 250 } },
      name("crater", ["all", kind("crater"), from(400, 2, 180, 3, 90, 4, 45, 5, 22, 6, 8, 7, 0)], { "text-font": [F.cond], "text-size": z(2, 11, 8, 15) }, MOON.ink, 1.6),
      name("height", ["all", kind("height"), from(500, 3, 200, 4, 90, 5, 40, 6, 0)], { "text-font": [F.serif], "text-size": z(2, 11, 8, 15) }, MOON.height, 2.2),
      name("sea", ["all", kind("sea"), from(600, 1.6, 350, 2.6, 150, 4, 0)], { "text-font": [F.serif], "text-size": z(1, 11.5, 5, 19), "text-letter-spacing": .1 }, MOON.sea, .6),
      { id: "landingdot", type: "circle", source: "names", filter: kind("landing"), minzoom: 1.6, paint: { "circle-radius": z(1.6, 2.2, 6, 4.5), "circle-color": MOON.landing, "circle-stroke-color": MOON.halo, "circle-stroke-width": 1.2 } },
      name("landing", kind("landing"), { "text-font": [F.semi], "text-size": z(2, 11, 7, 14), "text-anchor": "top", "text-offset": [0, .5] }, MOON.landing, 2.4),
    ],
  } as any;
}
