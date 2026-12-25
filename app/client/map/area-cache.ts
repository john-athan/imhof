import { keyOf } from "./tiles-math";

type TileStore = {
  match(key: string): Promise<Response | undefined>;
  put(key: string, value: Response): Promise<void>;
};

export async function savedBytes(cached?: Response) {
  if (!cached) return null;
  const data = await cached.arrayBuffer().catch(()=>null);
  if (!data?.byteLength || (cached.headers.has("x-size") && data.byteLength !== Number(cached.headers.get("x-size")))) return null;
  return data;
}

/** With no fetcher this only reads the local cache. No map request or cache update. */
export async function copyTiles(
  urls: string[], cache: TileStore, signal: AbortSignal, progress: (done: number, all: number) => void,
  previousBlank?: number[], fetchTile?: (url:string) => Promise<Response>,
) {
  const absent = new Set(previousBlank), blank: number[] = [];
  let at = 0, bytes = 0, failed = 0, done = 0;
  async function visit(i:number) {
    const url = urls[i], key = keyOf(url);
    const cached = await savedBytes(await cache.match(key));
    if (cached) {
      bytes += cached.byteLength; return;
    }
    if (!fetchTile) {
      if (absent.has(i)) blank.push(i);
      else failed++;
      return;
    }
    const r = await fetchTile(url);
    if (r.status === 404 || r.status === 204) {
      // A tile that used to exist is missing, even if a server now returns 404.
      if (previousBlank && !absent.has(i)) failed++;
      else blank.push(i);
      return;
    }
    if (!r.ok) { failed++; return; }
    const data = await r.arrayBuffer();
    if (!data.byteLength || signal.aborted) { failed++; return; }
    await cache.put(key, new Response(data, { headers: { "x-size": String(data.byteLength) } }));
    bytes += data.byteLength;
  }
  async function worker() {
    while (at < urls.length && !signal.aborted) {
      try { await visit(at++); }
      catch { failed++; }
      progress(++done, urls.length);
    }
  }
  await Promise.all(Array.from({length:6},worker));
  if (signal.aborted) throw new DOMException("aborted","AbortError");
  return {failed, bytes, blank:blank.sort((a,b)=>a-b)};
}
