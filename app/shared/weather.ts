// The weather over the map, now or at a chosen hour, on a small grid. Pure: what Open-Meteo answers goes in, what is painted comes out.
export const FIELDS = "temperature_2m,precipitation,rain,snowfall,cloud_cover,wind_speed_10m,wind_direction_10m,freezing_level_height,weather_code,direct_radiation,shortwave_radiation";
/** The air in layers: how cloudy it is on each pressure level and how high that level lies today. */
export const LEVELS = [1000, 975, 950, 925, 900, 850, 800, 700, 600, 500, 400, 300];
export const AIR = LEVELS.flatMap(l => [`cloud_cover_${l}hPa`, `geopotential_height_${l}hPa`]).join() + ",temperature_2m,dew_point_2m";
export type Values = Record<string, number | null>;
export type Answer = { elevation: number; current: { time: string; interval: number; temperature_2m: number | null; precipitation: number | null; rain: number | null; snowfall: number | null; cloud_cover: number | null; wind_speed_10m: number | null; wind_direction_10m: number | null; freezing_level_height: number | null; weather_code: number | null; direct_radiation?: number | null; shortwave_radiation?: number | null } };
export type Sky = "clear" | "fair" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";
/** `wet` 0 to 1, how thick it falls; `melt` the height in metres above which it falls as snow. */
export type Cell = { wet: number; melt: number };
/** `sun` 0 to 1: how much of the sunlight comes straight from the sun and can cast a shadow. */
export type Weather = { cells: Cell[]; sky: Sky; temp: number; wind: number; from: number; melt: number; wet: number; sun: number };
/** A deck of cloud, in metres above the sea. */
export type Deck = { base: number; top: number; cover: number };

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
/** Under a clear sky some 70 % and more of the light comes straight from the sun, under a closed deck next to nothing. */
export function sunlit(a: Answer): number {
  const all = a.current.shortwave_radiation ?? 0, direct = a.current.direct_radiation;
  return all < 5 || direct == null ? 1 - (a.current.cloud_cover ?? 0) / 100 * .9 : Math.min(1, direct / all / .7);
}
/** The decks above `floor`: where at least half the sky of a level is cloud. The lowest level cannot tell haze from cloud, so a deck that
 *  would start on the ground is lifted to where rising air condenses, 125 m for each degree between temperature and dew point.
 *  Against the reports of 35 airports (2026-12-25) half of the bases were within 155 m. */
export function decks(v: Values, floor: number, spread = (v.temperature_2m ?? 0) - (v.dew_point_2m ?? 0)): Deck[] {
  const all = LEVELS.flatMap(l => { const h = v[`geopotential_height_${l}hPa`], c = v[`cloud_cover_${l}hPa`]; return h == null || c == null ? [] : [[h, Math.min(1, c / 100)]]; }).sort((a, b) => a[0] - b[0]), up = all.filter(x => x[0] > floor), under = all[all.length - up.length - 1];
  if (!up.length) return [];
  const air = [[floor, under ? under[1] + (up[0][1] - under[1]) * (floor - under[0]) / (up[0][0] - under[0]) : up[0][1]], ...up], out: Deck[] = [];
  let open: Deck | null = null;
  air.forEach(([h, c], i) => {
    const [h0, c0] = air[i - 1] ?? [h, c], cross = c === c0 ? h : h0 + (h - h0) * (.5 - c0) / (c - c0);
    if (c >= .5) { if (!open) out.push(open = { base: i ? cross : h, top: h, cover: c }); open.top = h; open.cover = Math.max(open.cover, c); }
    else if (open) { open.top = cross; open = null; }
  });
  if (out[0]?.base === floor) out[0].base = floor + Math.max(0, spread) * 125;
  const joined: Deck[] = [];
  for (const d of out) { const l = joined[joined.length - 1]; if (l && d.base - l.top < 250) { l.top = d.top; l.cover = Math.max(l.cover, d.cover); } else if (d.top - d.base > 20) joined.push(d); }
  return joined;
}
/** One hour of an hourly answer, in the shape of a current one. */
export const hourOf = (hourly: Record<string, (number | null)[]>, i: number): Values => Object.fromEntries(Object.entries(hourly).map(([k, v]) => [k, v[i] ?? null]));
/** `list` runs row by row from the north-west; the one in the middle speaks for the place. */
export function weather(list: Answer[]): Weather {
  const cells = list.map(a => ({ wet: thickness((a.current.precipitation ?? 0) * 3600 / (a.current.interval || 3600)), melt: melts(a) })), i = list.length >> 1, c = list[i].current;
  return { cells, sky: sky(c.weather_code ?? 0), temp: Math.round(c.temperature_2m ?? 0) || 0, wind: Math.round(c.wind_speed_10m ?? 0), from: c.wind_direction_10m ?? 0, melt: Math.max(0, Math.round(cells[i].melt / 50) * 50), wet: cells[i].wet, sun: sunlit(list[i]) };
}
