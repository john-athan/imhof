import { expect, test } from "bun:test";
import { copyTiles } from "../client/map/area-cache";
import { keyOf } from "../client/map/tiles-math";

const urls = Array.from({length:101},(_,i)=>`https://example.invalid/planet/20261225/12/14/${i}.pbf`);

function fixture() {
  const tiles = new Map<string, Response>(), calls: string[] = [];
  const cache = {
    async match(url: string) { return tiles.get(url)?.clone(); },
    async put(url: string, r: Response) { tiles.set(url, r); },
  };
  const cancel = new AbortController();
  const run = (fetchTile?: (url:string)=>Promise<Response>, blank?:number[]) =>
    copyTiles(urls, cache, cancel.signal, ()=>{}, blank, fetchTile);
  const get = async (url:string) => { calls.push(url); return new Response("abc"); };
  return {tiles, calls, run, get, cancel};
}

test("a single failed tile in a large area is reported and retried on its own", async()=>{
  const {tiles, calls, run, get} = fixture();
  const outcome = await run(async url=>url===urls[80] ? new Response(null,{status:503}) : get(url));
  expect(outcome).toEqual({failed:1, bytes:300, blank:[]});
  expect(tiles.size).toBe(100);
  calls.length=0;
  expect(await run()).toEqual(outcome);
  expect(calls).toEqual([]);
  expect(await run(get)).toEqual({failed:0, bytes:303, blank:[]});
  expect(calls).toEqual([urls[80]]);
  expect(await run()).toEqual({failed:0, bytes:303, blank:[]});
  tiles.delete(keyOf(urls[2]));
  expect((await run()).failed).toBe(1);
  // A file that used to exist cannot silently turn into "no data".
  const lost = await run(async()=>new Response(null,{status:404}), []);
  expect(lost.failed).toBe(1);
  expect(lost.blank).toEqual([]);
});

test("empty coverage, truncated responses and user cancellation stay distinct",async()=>{
  const {tiles, calls, run, get, cancel} = fixture();
  const result = await run(async url=>url===urls[0] ? new Response(null,{status:204}) : get(url));
  expect(result).toEqual({failed:0, bytes:300, blank:[0]});
  expect(await run(undefined, result.blank)).toEqual(result);
  calls.length=0;
  tiles.set(keyOf(urls[27]),new Response("a",{headers:{"x-size":"3"}}));
  expect((await run(undefined, result.blank)).failed).toBe(1);
  expect(await run(get, result.blank)).toEqual({failed:0, bytes:303, blank:[]});
  expect(calls.sort()).toEqual([urls[0],urls[27]]);
  tiles.clear();
  await expect(run(async url=>{cancel.abort(); return get(url)})).rejects.toMatchObject({name:"AbortError"});
  expect(tiles.size).toBe(0);
});
