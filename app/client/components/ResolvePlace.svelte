<script lang="ts">
  import { untrack, onMount } from "svelte";
  import { t } from "../../shared/i18n";
  import type { Pending } from "../../shared/bookmarks";
  import { atPoint, coordinates, type Place } from "../../shared/places"; import { search } from "../lib/fallback";
  import { center } from "../map/controller";
  import { s } from "../lib/state.svelte";
  import Row from "./Row.svelte";

  let { entry, done }: {entry:Pending; done:(p?:Place)=>void} = $props();
  let dialog: HTMLDialogElement;
  let query = $state(untrack(()=>entry.name));
  const point = $derived(coordinates(query));
  let hits = $state<Place[]>([]), message = $state(""), searching = $state(false);
  let request: AbortController | undefined;
  onMount(()=>{
    const node = dialog;
    node.showModal();
    return ()=>{ request?.abort(); node.close(); };
  });
  function reset() {
    request?.abort(); request = undefined;
    hits = []; message = ""; searching = false;
  }
  async function lookup() {
    if (point || !query.trim() || searching) return;
    const run = request = new AbortController();
    message = ""; searching = true;
    try {
      const results = (await search(query.trim(), center(), s.zoom, run.signal)).list;
      if (run.signal.aborted) return;
      hits = results;
      if (!hits.length) message = t("nothingFoundToast",{q:query.trim()});
    } catch { if (!run.signal.aborted) message = t("searchDown"); }
    finally { if (request === run) searching = false; }
  }
</script>

<dialog bind:this={dialog} oncancel={() => done()} aria-labelledby="resolve-name" data-nodrag>
  <h2 id="resolve-name">{entry.name}</h2>
  <label>{t("places.where")}
    <input bind:value={query} oninput={reset} maxlength="512" autocomplete="off" spellcheck="false" />
  </label>
  {#if point}
    <Row p={atPoint(point)} icon="marker" onpick={()=>done(atPoint(point!))} />
  {:else}
    <p>{t("places.lookup")}</p>
    <button disabled={searching || !query.trim()} onclick={lookup}>{t(searching ? "searching" : "trip.search")}</button>
    {#if message}<p role="status">{message}</p>{/if}
    {#each hits as p}<Row {p} onpick={()=>done(p)} />{/each}
  {/if}
  <button class="dismiss" onclick={()=>done()}>{t("cancel")}</button>
</dialog>
<style>
  dialog{width:min(92vw,460px);max-height:80dvh;padding:20px;overflow-wrap:anywhere;border:0;border-radius:22px;background:var(--paper);color:var(--ink);box-shadow:0 10px 38px rgb(var(--shadow)/.3)}
  dialog::backdrop{background:rgb(10 20 30/.48)}
  h2{margin:0 0 12px}p,label{font-size:15px;color:var(--soft);margin:10px 0}
  input,button{width:100%;min-height:44px;padding:8px 12px;font-size:16px;border:0;background:var(--paper2);color:var(--ink);border-radius:14px;margin-top:8px}
  button{font-weight:600}button:not(.dismiss){background:var(--accentSoft);color:var(--accent)}
  button:disabled{opacity:.5}
</style>
