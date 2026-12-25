// Contour lines from the terrain tiles: decode, smooth, march the squares, join the segments, write a vector tile.
import { SRC } from "../../shared/sources";
import { contours, encodeTile } from "./contour";

const steps = (z: number) => (z <= 11 ? [100, 500] : z === 12 ? [50, 250] : z === 13 ? [20, 100] : [20, 100]);
self.onmessage = async (e: MessageEvent) => {
  const { id, z, x, y, only } = e.data;
  try {
    const zz = Math.min(z, 14), r = await fetch(SRC.dem.replace("{z}", zz).replace("{x}", x).replace("{y}", y));
    if (!r.ok) throw new Error(String(r.status));
    const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(bmp, 0, 0);
    const px = g.getImageData(0, 0, bmp.width, bmp.height).data, N = 128, k = bmp.width / N, h = new Float32Array((N + 1) * (N + 1));
    const at = (i: number, j: number) => { const q = (Math.min(j, bmp.height - 1) * bmp.width + Math.min(i, bmp.width - 1)) * 4; return px[q] * 256 + px[q + 1] + px[q + 2] / 256 - 32768; };
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      // average a small neighbourhood: the raw data carries every ditch
      let s = 0, n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { s += at(Math.max(0, i * k + a * 2), Math.max(0, j * k + b * 2)); n++; }
      h[j * (N + 1) + i] = s / n;
    }
    const [step, index] = steps(z);
    const buf = encodeTile(contours(h, N, step, only), N, index);
    (self as any).postMessage({ id, buf }, [buf.buffer]);
  } catch (err) { (self as any).postMessage({ id, error: String(err) }); }
};
