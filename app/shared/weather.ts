// The weather over the map right now, on a small grid. Pure: what Open-Meteo answers goes in, what is painted comes out.
export const FIELDS = "temperature_2m,precipitation,rain,snowfall,cloud_cover,wind_speed_10m,wind_direction_10m,freezing_level_height,weather_code";
export type Answer = { elevation: number; current: { time: string; interval: number; temperature_2m: number | null; precipitation: number | null; rain: number | null; snowfall: number | null; cloud_cover: number | null; wind_speed_10m: number | null; wind_direction_10m: number | null; freezing_level_height: number | null; weather_code: number | null } };
export type Sky = "clear" | "fair" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";
/** `wet` 0 to 1, how thick it falls; `melt` the height in metres above which it falls as snow. */
export type Cell = { wet: number; cloud: number; melt: number };
export type Weather = { cells: Cell[]; sky: Sky; temp: number; wind: number; from: number; melt: number; wet: number };

export function sky(code: number): Sky {
  if (code >= 95) return "storm"; if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow"; if (code >= 61) return "rain";
  if (code >= 51) return "drizzle"; if (code === 45 || code === 48) return "fog"; return code >= 3 ? "cloudy" : code >= 1 ? "fair" : "clear";
}
/** A drizzle has to show and a downpour must not hide the map, so it grows with the root. Under 0.1 mm an hour is dry. */
export const thickness = (mmPerHour: number) => (mmPerHour < .1 ? 0 : Math.min(1, .16 + .84 * Math.sqrt(mmPerHour / 8)));
/** Snow melts some 250 m below the freezing level. What the model says falls on the ground there has the last word; near zero it can
 *  report snow and book the amount as rain (Rauschberg, 2026-12-25: code 71, -0.1 degrees, 0.2 mm rain), and then the reported kind counts. */
export function melts(a: Answer): number {
  const c = a.current, zero = c.freezing_level_height ?? a.elevation + (c.temperature_2m ?? 10) / .0065, m = zero - 250, rain = (c.rain ?? 0) > 0, snow = (c.snowfall ?? 0) > 0;
  if (rain && snow) return m;
  if (snow || (rain && sky(c.weather_code ?? 0) === "snow")) return Math.min(m, a.elevation - 50);
  return rain ? Math.max(m, a.elevation + 50) : m;
}
/** `list` runs row by row from the north-west; the one in the middle speaks for the place. */
export function weather(list: Answer[]): Weather {
  const cells = list.map(a => ({ wet: thickness((a.current.precipitation ?? 0) * 3600 / (a.current.interval || 3600)), cloud: (a.current.cloud_cover ?? 0) / 100, melt: melts(a) })), i = list.length >> 1, c = list[i].current;
  return { cells, sky: sky(c.weather_code ?? 0), temp: Math.round(c.temperature_2m ?? 0) || 0, wind: Math.round(c.wind_speed_10m ?? 0), from: c.wind_direction_10m ?? 0, melt: Math.max(0, Math.round(cells[i].melt / 50) * 50), wet: cells[i].wet };
}
