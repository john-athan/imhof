// Asks for the weather on a grid over what the map shows, and along a route.
import { SRC } from "../../shared/sources";
import { AIR, decks, FIELDS, hourOf, weather, type Answer, type Deck, type Values, type Weather } from "../../shared/weather";
import { AHEAD, type Hours, type Spot } from "../../shared/ahead";
import { air, DAYS, days, POINT, type Air, type Day } from "../../shared/point";
import type { Pt } from "../../shared/geo";
import { airOf, type Air as Outside } from "../../shared/hike";

/** Points along a side: of the grid for rain and snow, and of the coarser one for the clouds, which asks for many levels. */
export const GRID = 5, DECKS = 3;
/** Mercator units, 0 to 1 over the world: middle and side of the square the grid covers. `hour` is null for now. */
export type Field = Weather & { x: number; y: number; side: number; at: number; hour: number | null; decks: Deck[][] };
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16);
async function ask(q: string, signal: AbortSignal): Promise<any[]> { const r = await fetch(`${SRC.weather}?${q}`, { signal }); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); return Array.isArray(j) ? j : [j]; }

export async function weatherOver(x: number, y: number, side: number, hour: number | null, signal: AbortSignal): Promise<Field> {
  const grid = async (n: number, fields: string): Promise<(Answer & { current: Values })[]> => {
    const lat: string[] = [], lon: string[] = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const mx = x + (i / (n - 1) - .5) * side, my = Math.min(.999, Math.max(.001, y + (j / (n - 1) - .5) * side));
      lon.push((((mx % 1 + 1) % 1) * 360 - 180).toFixed(3)); lat.push((Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180 / Math.PI).toFixed(3));
    }
    const list = await ask(`latitude=${lat}&longitude=${lon}&${hour === null ? `current=${fields}` : `hourly=${fields}&start_hour=${iso(hour)}&end_hour=${iso(hour)}`}`, signal);
    return hour === null ? list : list.map(a => ({ elevation: a.elevation, current: { ...hourOf(a.hourly, 0), interval: 3600 } as any }));
  };
  const [ground, air] = await Promise.all([grid(GRID, FIELDS), grid(DECKS, AIR)]);
  return { ...weather(ground), decks: air.map(a => decks(a.current, a.elevation)), x, y, side, at: Date.now(), hour };
}
/** The air at one point and its height, with the lowest ground close by for the clouds that lie there; and the next days. */
export async function weatherAt(at: Pt, e: number, low: { at: Pt; e: number }, hour: number | null, signal: AbortSignal): Promise<{ air: Air; days: Day[] }> {
  const place = `latitude=${at[1].toFixed(4)},${low.at[1].toFixed(4)}&longitude=${at[0].toFixed(4)},${low.at[0].toFixed(4)}&elevation=${Math.round(e)},${Math.round(low.e)}`, fields = `${POINT},${AIR}`;
  const [now, next] = await Promise.all([ask(`${place}&${hour === null ? `current=${[...new Set(fields.split(","))]}` : `hourly=${[...new Set(fields.split(","))]}&start_hour=${iso(hour)}&end_hour=${iso(hour)}`}`, signal), ask(`latitude=${at[1].toFixed(4)}&longitude=${at[0].toFixed(4)}&elevation=${Math.round(e)}&daily=${DAYS}&timezone=auto&forecast_days=4`, signal)]);
  const [v, l] = now.map(a => (hour === null ? a.current : hourOf(a.hourly, 0)) as Values);
  return { air: air(v, e, { e: low.e, v: l }), days: days(next[0].daily) };
}
export async function weatherAlong(spots: Spot[], signal: AbortSignal): Promise<Hours[]> {
  const H = 3600000, from = Math.floor(spots[0].at / H) * H, to = Math.ceil(spots[spots.length - 1].at / H) * H;
  const list = await ask(`latitude=${spots.map(p => p.lat.toFixed(3))}&longitude=${spots.map(p => p.lon.toFixed(3))}&elevation=${spots.map(p => Math.round(p.e))}&hourly=${AHEAD}&start_hour=${iso(from)}&end_hour=${iso(to)}`, signal);
  return list.map(a => ({ from, hourly: a.hourly }));
}
/** What the hours of a walk bring at several goals, each at its own height. */
export async function weatherAtGoals(goals: { at: Pt; e: number }[], from: number, to: number, signal: AbortSignal): Promise<Outside[]> {
  const list = await ask(`latitude=${goals.map(g => g.at[1].toFixed(3))}&longitude=${goals.map(g => g.at[0].toFixed(3))}&elevation=${goals.map(g => Math.round(g.e))}&hourly=temperature_2m,precipitation,snow_depth,wind_gusts_10m,weather_code,uv_index&start_hour=${iso(from)}&end_hour=${iso(to)}`, signal);
  return list.map(a => airOf(a.hourly));
}
