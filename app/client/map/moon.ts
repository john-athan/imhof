// The map of the Moon: a second MapLibre map over the one of the Earth, alive only while someone looks at it. The coarse
// tiles come with the app; the fine ones are cut here from the mosaic, of which only the needed pieces are fetched.
import { Map as GLMap, addProtocol } from "maplibre-gl";
import { moonStyle } from "./style";
import { SRC } from "../../shared/sources";
import { Cog, SIDE } from "../../shared/cog";
import { cut, type Name } from "../../shared/moon";
import { MOON_TONE } from "../../shared/light";

let cog: Cog | null = null;
const tones = Uint32Array.from(MOON_TONE, ([r, g, b]) => 0xff000000 | b << 16 | g << 8 | r);
function protocol() {
  if (cog) return; cog = new Cog(async (a, b) => { const r = await fetch(SRC.moon, { headers: { range: `bytes=${a}-${b}` } }); if (r.status !== 206) throw new Error(`${r.status} for the Moon`); return r.arrayBuffer(); });
  addProtocol("moon", async (q, stop) => {
    const [z, x, y] = q.url.slice(7).split("/").map(Number);
    await new Promise(ok => setTimeout(ok, 120)); stop.signal.throwIfAborted(); // zooming runs past many tiles nobody will see
    const grey = await cut(cog!, z, x, y), px = new Uint32Array(grey.length); stop.signal.throwIfAborted();
    for (let i = 0; i < px.length; i++) px[i] = tones[grey[i]];
    return { data: await createImageBitmap(new ImageData(new Uint8ClampedArray(px.buffer), SIDE, SIDE)) };
  });
}

/** Shows the near side, as it is seen from home. Returns what takes the map away again. */
export function openMoon(el: HTMLElement, failed: () => void): () => void {
  protocol(); let map: GLMap | null = null, gone = false;
  fetch("/moon/names.json").then(r => r.json() as Promise<Name[]>).catch(() => []).then(names => {
    if (gone) return; const fits = Math.log2(Math.min(el.clientWidth, el.clientHeight) * .88 * Math.PI / SIDE);
    map = new GLMap({ container: el, style: moonStyle(names), center: [0, 0], zoom: fits, minZoom: fits - 1.2, maxZoom: 9.4, maxPitch: 70, attributionControl: false, fadeDuration: 180, pixelRatio: Math.min(devicePixelRatio, 2.5), canvasContextAttributes: { antialias: devicePixelRatio < 2 }, rollEnabled: false } as any);
    (globalThis as any).__moon = map;
    let told = false; map.on("error", e => { if ((e as any).sourceId === "fine" && !told && e.error?.name !== "AbortError") { told = true; failed(); } });
  });
  return () => { gone = true; map?.remove(); map = null; (globalThis as any).__moon = undefined; };
}
