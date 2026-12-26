// Where the sun stands, from time and place (the NOAA approximation, good to a fraction of a degree).
const R = Math.PI / 180;
export type Sun = { altitude: number; azimuth: number };

/** Degrees; azimuth clockwise from north. */
export function sun(date: Date, lat: number, lon: number): Sun {
  const d = date.getTime() / 86400000 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * R, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = (23.439 - 0.00000036 * d) * R;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  return over(ra, dec, d, lat, lon);
}
/** How a body at that right ascension and declination (radians) stands over a place, `d` days after noon of 1 January 2000. */
export function over(ra: number, dec: number, d: number, lat: number, lon: number): Sun {
  const gmst = (18.697374558 + 24.06570982441908 * d) * 15;
  const ha = (gmst + lon) * R - ra, f = lat * R;
  const alt = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(f) - Math.sin(f) * Math.cos(ha));
  return { altitude: alt / R, azimuth: ((az / R) % 360 + 360) % 360 };
}

export type Light = "morgen" | "mittag" | "abend" | "nacht";
export const LIGHTS: Light[] = ["morgen", "mittag", "abend", "nacht"];

/** The light of the hour: night once the sun is well under, morning and evening while it stands low. In a northern
 *  winter the noon sun barely clears 18 degrees, so "low" ends at 9, not at a summer's 20. */
export function lightAt(s: Sun): Light {
  if (s.altitude < -5) return "nacht";
  if (s.altitude > 9) return "mittag";
  return s.azimuth < 180 ? "morgen" : "abend";
}
