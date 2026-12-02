// From OSM tags to the 32 bits of shared/router/format.ts. Defaults follow German and Austrian road law.
import { BIKE_B, BIKE_F, CAR_B, CAR_F, CLASS, DEST, FOOT, LINK, ROUND, TOLL, TUNNEL } from "../../shared/router/format";
import type { Tags } from "./pbf";

const YES = new Set(["yes", "designated", "permissive", "official", "destination", "customers", "delivery", "permit"]), NO = new Set(["no", "private", "agricultural", "forestry", "use_sidepath", "military", "emergency", "agricultural;forestry", "forestry;agricultural", "restricted"]);
const CAR = new Set(["motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "road"]);
const SKIP = new Set(["proposed", "construction", "platform", "rest_area", "services", "razed", "abandoned", "bus_stop", "elevator", "corridor", "raceway", "disused", "bus_guideway", "busway", "via_ferrata", "no"]);
const speed = (s: string | undefined): number => { if (!s) return 0; if (s === "none" || /motorway/.test(s)) return 130; if (s === "walk" || /living/.test(s)) return 10; if (/urban/.test(s)) return 50; if (/rural/.test(s)) return 100; const n = parseInt(s, 10); return Number.isFinite(n) ? (/mph/.test(s) ? Math.round(n * 1.609) : n) : 0; };

export function attrOf(t: Tags): number | null {
  let h = t.highway ?? "", link = false;
  if (t.route === "ferry") h = "ferry";
  else if (!h || SKIP.has(h)) return null;
  if (h.endsWith("_link")) { link = true; h = h.slice(0, -5); }
  if (h === "busway" || t.service === "drive-through") return null;
  let c = CLASS.indexOf(h as any); if (c < 0) c = CLASS.indexOf("path");
  const pick = (...ks: string[]) => { for (const k of ks) if (t[k] !== undefined) return t[k]; return undefined; };
  const allow = (v: string | undefined, def: boolean) => (v === undefined ? def : NO.has(v) ? false : YES.has(v) ? true : def);
  const motorroad = t.motorroad === "yes", mw = h === "motorway" || motorroad;

  const carTag = pick("motorcar", "motor_vehicle", "vehicle", "access");
  let car = allow(carTag, CAR.has(h)); if (h === "ferry") car = allow(carTag, t.motor_vehicle === "yes" || t.motorcar === "yes" || (t.motor_vehicle === undefined && t.foot === undefined));
  if (!CAR.has(h) && h !== "ferry" && !["yes", "designated", "permissive", "destination"].includes(pick("motorcar", "motor_vehicle") ?? "")) car = false;
  if (h === "track" && pick("motorcar", "motor_vehicle", "vehicle", "access") === undefined) car = false;
  if (t["psv"] === "designated" && carTag === undefined && h === "service") car = false;

  const bTag = pick("bicycle", "vehicle", "access"), own = t.bicycle;
  let bike = allow(bTag, !mw && !["footway", "pedestrian", "steps", "bridleway"].includes(h));
  if (["footway", "pedestrian", "bridleway"].includes(h) && !["yes", "designated", "permissive", "official"].includes(own ?? "")) bike = false;
  if (h === "steps" || own === "dismount" || (mw && !YES.has(own ?? ""))) bike = false;
  if (t.sac_scale && !own && !["hiking", "strolling"].includes(t.sac_scale)) bike = false;

  let foot = allow(pick("foot", "access"), !mw && h !== "cycleway"); if (mw && t.foot !== "yes") foot = false;
  if (h === "trunk" && t.foot === undefined && t.sidewalk === undefined) foot = !motorroad && foot;

  const way = t.oneway ?? (h === "motorway" || t.junction === "roundabout" || t.junction === "circular" ? "yes" : "no");
  const one = ["yes", "true", "1"].includes(way) ? 1 : way === "-1" || way === "reverse" ? -1 : 0;
  const contra = t["oneway:bicycle"] === "no" || ["cycleway", "cycleway:left", "cycleway:both", "cycleway:right"].some(k => (t[k] ?? "").startsWith("opposite")) || t["cycleway:left:oneway"] === "no" || t["cycleway:left:oneway"] === "-1";
  const bOne = t["oneway:bicycle"] === "yes" ? (one || 1) : contra ? 0 : one;
  const oneMotor = t["oneway:motor_vehicle"] === "yes" || t["oneway:motorcar"] === "yes" ? 1 : one;
  let a = c;
  if (car) a |= (oneMotor >= 0 ? CAR_F : 0) | (oneMotor <= 0 ? CAR_B : 0);
  if (bike) a |= (bOne >= 0 ? BIKE_F : 0) | (bOne <= 0 ? BIKE_B : 0);
  if (foot) a |= FOOT;
  if (!(a & (CAR_F | CAR_B | BIKE_F | BIKE_B | FOOT))) return null;

  const s = t.surface ?? "", grade = t.tracktype ?? "", smooth = t.smoothness ?? "";
  let sf = /^(asphalt|paved|concrete|paving_stones|concrete:plates|concrete:lanes|metal|wood|chipseal)/.test(s) ? 0 : /^(sett|compacted|fine_gravel|unhewn_cobblestone|cobblestone|grass_paver)/.test(s) ? 1 : /^(gravel|unpaved|pebblestone|ground|dirt|earth)/.test(s) ? 2 : /^(mud|sand|grass|rock|stone|snow)/.test(s) ? 3
    : grade ? (grade === "grade1" ? 0 : grade === "grade2" ? 1 : grade === "grade3" ? 2 : 3) : h === "track" ? 2 : h === "path" || h === "bridleway" ? 2 : h === "footway" ? 1 : 0;
  if (/^(very_bad|horrible|very_horrible|impassable)/.test(smooth)) sf = 3; else if (smooth === "bad") sf = Math.max(sf, 2) as number;
  a |= sf << 10;
  if (t.junction === "roundabout" || t.junction === "circular") a |= ROUND;
  if (link) a |= LINK;
  if (t.toll === "yes" || t["toll:motorcar"] === "yes") a |= TOLL;
  if (t.tunnel && t.tunnel !== "no") a |= TUNNEL;
  if (["destination", "customers", "delivery", "permit"].includes(carTag ?? "") || t.service === "driveway" || t.service === "parking_aisle") a |= DEST;
  const cw = ["cycleway", "cycleway:right", "cycleway:both", "cycleway:left"].map(k => t[k] ?? "");
  const cyc = t.bicycle_road === "yes" || t.cyclestreet === "yes" ? 3 : h === "cycleway" || (["path", "footway", "track"].includes(h) && own === "designated") || cw.some(x => x === "track" || x === "separate") ? 2 : cw.some(x => /^(lane|shared_lane|share_busway|opposite)/.test(x)) ? 1 : 0;
  a |= cyc << 17;
  const v = speed(t.maxspeed ?? t["maxspeed:forward"] ?? t["maxspeed:type"] ?? t["zone:maxspeed"]?.replace(/^\w\w:/, "")); a |= Math.min(31, Math.round(v / 5)) << 19;
  const sac = t.sac_scale ?? "", mtb = parseInt(t["mtb:scale"] ?? "0", 10) || 0;
  a |= Math.max(/alpine/.test(sac) ? 3 : sac === "demanding_mountain_hiking" ? 2 : sac === "mountain_hiking" ? 1 : 0, Math.min(3, mtb)) << 28;
  return a;
}
/** Street name, number and where a ramp leads: what the turns say. Tabs between, so one string per road. */
export const nameOf = (t: Tags): string => { const ref = (t.ref ?? "").split(";")[0].trim(), dest = [t["destination:ref"], t.destination].filter(Boolean).join(" ").replaceAll(";", ", "); return t.name || ref || dest ? [t.name ?? "", ref, dest].join("\t").replace(/\t+$/, "") : ""; };
/** Barriers: 1 stops cars, 2 stops bicycles, 4 stops everyone. */
export function barrierOf(t: Tags): number {
  const b = t.barrier; if (!b) return 0; const car = t.motor_vehicle ?? t.motorcar ?? t.vehicle ?? t.access, bike = t.bicycle ?? t.vehicle ?? t.access, foot = t.foot ?? t.access, closed = (v?: string) => v === "no" || v === "private";
  if (["entrance", "toll_booth", "border_control", "kerb", "height_restrictor", "cattle_grid", "sally_port"].includes(b)) return closed(car) ? 1 : 0;
  const def = ["bollard", "block", "cycle_barrier", "motorcycle_barrier", "jersey_barrier", "log", "debris", "planter", "chain", "kissing_gate", "stile", "turnstile", "full-height_turnstile", "bus_trap"].includes(b);
  let f = 0; if (car ? closed(car) : def) f |= 1; if (bike ? closed(bike) : ["stile", "kissing_gate", "turnstile", "full-height_turnstile"].includes(b)) f |= 2; if (closed(foot) && !t.bicycle) f |= 4;
  return f;
}
