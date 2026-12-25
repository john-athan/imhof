// Asks for the weather on a grid over what the map shows.
import { SRC } from "../../shared/sources";
import { FIELDS, weather, type Answer, type Weather } from "../../shared/weather";

export const GRID = 5;
/** Mercator units, 0 to 1 over the world: middle and side of the square the grid covers. */
export type Field = Weather & { x: number; y: number; side: number; at: number };
export async function weatherOver(x: number, y: number, side: number, signal: AbortSignal): Promise<Field> {
  const lat: string[] = [], lon: string[] = [];
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const mx = x + (i / (GRID - 1) - .5) * side, my = Math.min(.999, Math.max(.001, y + (j / (GRID - 1) - .5) * side));
    lon.push((((mx % 1 + 1) % 1) * 360 - 180).toFixed(3)); lat.push((Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180 / Math.PI).toFixed(3));
  }
  const r = await fetch(`${SRC.weather}?latitude=${lat}&longitude=${lon}&current=${FIELDS}`, { signal }); if (!r.ok) throw new Error(String(r.status));
  return { ...weather(await r.json() as Answer[]), x, y, side, at: Date.now() };
}
