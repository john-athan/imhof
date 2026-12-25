<script lang="ts">
  import { onMount } from "svelte";
  import { t } from "../../shared/i18n";
  import { PLACE_BYTES, namedPin, previewPlaces, readPlaceFile, writePlaces, type Pending, type PlaceFile } from "../../shared/bookmarks";
  import ResolvePlace from "./ResolvePlace.svelte";
  import { s, keep, toast } from "../lib/state.svelte";
  import { exportPlaces } from "../lib/native";
  import type { Place } from "../../shared/places";

  let picker: HTMLInputElement;
  let incoming = $state<PlaceFile | null>(null);
  const preview = $derived(incoming && previewPlaces(s.saved, incoming.places));
  let resolving = $state<Pending | null>(null);
  let problem = $state("");

  onMount(() => {
    const report = (event: Event) => toast(t((event as CustomEvent).detail ? "places.written" : "places.failed"));
    function back(event: Event) {
      if (!incoming) return;
      event.preventDefault();
      if (resolving) resolving = null;
      else { incoming = null; problem = ""; }
    }
    window.addEventListener("imhof-places-back", back);
    window.addEventListener("imhof-export", report);
    return () => {
      window.removeEventListener("imhof-places-back", back);
      window.removeEventListener("imhof-export", report);
    };
  });
  async function check() {
    const file = picker.files?.[0];
    picker.value = "";
    if (!file) return;
    problem = ""; incoming = null;
    try {
      if (file.size > PLACE_BYTES) throw new RangeError();
      incoming = readPlaceFile(new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer()));
      s.detent = "full";
    } catch { problem = t("places.invalid"); }
  }
  function resolve(p?: Place) {
    const item = resolving;
    resolving = null;
    if (!incoming || !item || !p) return;
    try {
      const pin = namedPin(p, item.name);
      writePlaces([pin]);
      incoming.places.push(pin);
      incoming.pending = incoming.pending.filter(o=>o.row !== item.row);
      problem = "";
    } catch { problem = t("places.invalid"); }
  }
  function apply() {
    if (!preview?.add.length) return;
    const updated = [...s.saved, ...preview.add];
    try { writePlaces(updated); }
    catch { problem = t("places.limit"); return; }
    try {
      keep("saved", updated);
      s.saved = updated; incoming = null; problem = "";
    } catch { problem = t("places.failed"); }
  }
  function save() {
    problem = "";
    try { exportPlaces(writePlaces(s.saved)); }
    catch { problem = t("places.invalid"); }
  }
</script>

<input hidden type="file" accept=".geojson,.json,.csv,application/geo+json,application/json,text/csv" bind:this={picker} onchange={check} />
{#if resolving}<ResolvePlace entry={resolving} done={resolve} />{/if}
<section>
  {#if preview && incoming}
    <p class="note" role="status">{t("places.preview", {new:preview.add.length, existing:preview.duplicates})}</p>
    {#if preview.add.length}
      <ul data-nodrag>{#each preview.add as p}<li>{p.name} <small>{p.address}</small></li>{/each}</ul>
    {/if}
    {#if incoming.pending.length}
      <p>{t("places.pending", {n:incoming.pending.length})}</p>
      <ul data-nodrag>{#each incoming.pending as item (item.row)}
        <li><button class="resolve" onclick={() => resolving = item}>{item.row}. {item.name}</button></li>
      {/each}</ul>
    {/if}
    <div>
      <button onclick={() => { incoming = null; problem = ""; }}>{t("cancel")}</button>
      {#if preview.add.length}<button class="accept" onclick={apply}>{t("places.add", {n:preview.add.length})}</button>{/if}
    </div>
  {:else}
    <div>
      <button disabled={!s.saved.length} onclick={save}>{t("places.export")}</button>
      <button onclick={() => picker.click()}>{t("places.import")}</button>
    </div>
    <p class="note">{t("places.help")}</p>
    {#if !s.saved.length}<p class="note">{t("savedNone")}</p>{/if}
  {/if}
  {#if problem}<p role="alert">{problem}</p>{/if}
</section>
<style>
  section{margin:4px 0 10px}
  div{display:flex;gap:8px;flex-wrap:wrap}
  button{flex:1 1 124px;padding:10px 8px;min-height:44px;background:var(--paper2);border:0;border-radius:12px;font-size:15px;font-weight:600}
  button:disabled{opacity:.5}.accept{background:var(--accentSoft);color:var(--accent)}
  ul{padding:0 12px;max-height:23vh;overflow:auto;list-style:none;border-radius:12px;background:var(--paper2);margin:0 0 10px;overflow-wrap:anywhere}
  li{padding:6px 0}
  .resolve{width:100%;text-align:left;color:var(--accent);overflow-wrap:anywhere;padding:0}
  small{display:block;color:var(--soft)}
  .note,p{font-size:14px}
</style>
