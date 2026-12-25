export type Box = [number, number, number, number]; // west, south, east, north
/** The tile set's path carries its build date; a saved tile is found under any of them. */
export const keyOf = (url: string) => url.replace(/\/planet\/[^/]+\//, "/planet/-/");
export const tileX = (lon: number, z: number) => Math.floor((lon + 180) / 360 * 2 ** z);
export const tileY = (lat: number, z: number) => Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z);
export const AREA_LIMIT = 9000;

// Count at most 28 rectangles, even if the screen spans the entire world.
function* ranges([west, south, east, north]: Box) {
  const end = east < west ? east + 360 : east;
  for (const dem of [false, true]) {
    for (let z = 0; z <= (dem ? 12 : 14); z++) {
      const n = 2 ** z, first = tileX(west, z);
      const width = Math.min(n, tileX(end, z) - first + 1);
      const y = (lat: number) => Math.max(0, Math.min(n - 1, tileY(Math.max(-85.051129, Math.min(85.051129, lat)), z)));
      yield { dem, z, n, first: (first % n + n) % n, width, top: y(north), bottom: y(south) };
    }
  }
}

export function tileCount(box: Box) {
  if (box.length !== 4 || !box.every(Number.isFinite) || box[1] > box[3] || box[2] + 360 < box[0]) return Infinity;
  let count = 0;
  for (const {width,top,bottom} of ranges(box)) count += width * (bottom - top + 1);
  return Number.isSafeInteger(count) && count > 0 ? count : Infinity;
}

export function areaTiles(box: Box, vector: string, dem: string): string[] {
  if (tileCount(box) > AREA_LIMIT) throw new RangeError();
  const out: string[] = [];
  for (const r of ranges(box)) {
    const template = (r.dem ? dem : vector).replace("{z}", String(r.z));
    for (let i = 0; i < r.width; i++) {
      const column = template.replace("{x}", String((r.first + i) % r.n));
      for (let y = r.top; y <= r.bottom; y++) out.push(column.replace("{y}", String(y)));
    }
  }
  return out;
}
export type Area = { id: string; name: string; box: Box; tiles: number; bytes: number; at: number; blank?: number[]; template?: string };
