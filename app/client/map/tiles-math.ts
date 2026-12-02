export type Box = [number, number, number, number]; // west, south, east, north
/** The tile set's path carries its build date; a saved tile is found under any of them. */
export const keyOf = (url: string) => url.replace(/\/planet\/[^/]+\//, "/planet/-/");
export const tileX = (lon: number, z: number) => Math.floor((lon + 180) / 360 * 2 ** z);
export const tileY = (lat: number, z: number) => Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z);
export function areaTiles([w, s, e, n]: Box, vector: string, dem: string): string[] {
  const out: string[] = [];
  const range = (t: string, z1: number) => { for (let z = 0; z <= z1; z++) for (let x = tileX(w, z); x <= tileX(e, z); x++) for (let y = tileY(n, z); y <= tileY(s, z); y++) out.push(t.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y))); };
  range(vector, 14); range(dem, 12);
  return out;
}
export type Area = { id: string; name: string; box: Box; tiles: number; bytes: number; at: number };
