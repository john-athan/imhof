<script lang="ts">
  import { onMount } from "svelte";
  import { t, locale } from "../../shared/i18n";
  import { coordinates, atPoint, type Place } from "../../shared/places"; import { search } from "../lib/fallback";
  import type { Appointment } from "../../shared/links";
  import { s } from "../lib/state.svelte";
  import { endGuide, routeTo } from "../lib/actions";
  import { center } from "../map/controller";
  import Row from "./Row.svelte";

  let { request }: { request: Appointment } = $props();
  let dialog: HTMLDialogElement;
  let now = $state(Date.now()), searching = $state(false), message = $state("");
  let results = $state<Place[]>([]);
  const controller = new AbortController();
  const point = $derived(coordinates(request.address));
  const local = $derived.by(() => {
    const term = request.address.toLowerCase();
    const matches = [s.home,s.work,...s.saved].filter((p):p is Place => !!p &&
      (p.name.toLowerCase().includes(term) || p.address.toLowerCase().includes(term) ||
       (p.name.length > 3 && term.includes(p.name.toLowerCase()))));
    return [...new Map(matches.map(p=>[p.id,p])).values()];
  });
  const time = $derived(new Date(request.arrival).toLocaleString(locale(), { weekday:"short", day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" }));
  onMount(() => {
    const node = dialog;
    node.showModal();
    const timer = setInterval(() => now = Date.now(), 15000);
    return () => { controller.abort(); clearInterval(timer); node.close(); };
  });
  async function lookup() {
    searching = true; message = "";
    try {
      results = (await search(request.address, center(), s.zoom, controller.signal)).list;
      if (!results.length) message = t("nothingFoundToast", {q:request.address});
    } catch { message = t("searchDown"); }
    finally { searching = false; }
  }
  function choose(p: Place) {
    const {arrival} = request;
    if (arrival <= Date.now()) { now = Date.now(); return; }
    if (s.view === "guide") endGuide();
    s.appointment = null; s.editing = null; s.typing = false;
    routeTo(p, undefined, arrival);
  }
</script>

<dialog bind:this={dialog} oncancel={() => s.appointment = null} aria-labelledby="appointment-time">
  <h2 id="appointment-time">{t("trip.arrival",{time})}</h2>
  <h1>{request.address}</h1>
  {#if request.arrival <= now}
    <p>{t("trip.expired")}</p>
  {:else}
    {#if !point && !results.length}
      <p>{t("trip.privacy")}</p>
      <button class="lookup" disabled={searching} onclick={lookup}>{t(searching ? "searching" : "trip.search")}</button>
      {#if message}<p role="status">{message}</p>{/if}
    {/if}
    {#if point || local.length || results.length}
      <p>{t("trip.pick")} {t("trip.route")}</p>
      {#if s.view === "guide"}<p>{t("trip.guide")}</p>{/if}
      {#if point}
        {@const p = {...atPoint(point), name:request.address, kind:t("kind.shared")}}
        <Row {p} icon="marker" onpick={() => choose(p)} />
      {:else}
        {#each local as p}<Row {p} icon="star" onpick={() => choose(p)} />{/each}
        {#each results as p}<Row {p} onpick={() => choose(p)} />{/each}
      {/if}
    {/if}
  {/if}
  <button class="cancel" onclick={() => s.appointment = null}>{t("cancel")}</button>
</dialog>
<style>
  dialog{width:min(92vw,460px);max-height:80dvh;padding:20px;overflow-wrap:anywhere;border:0;border-radius:22px;background:var(--paper);color:var(--ink);box-shadow:0 10px 38px rgb(var(--shadow)/.3)}
  dialog::backdrop{background:rgb(10 20 30/.48)}
  h2{color:var(--accent);margin:0 0 8px}p{font-size:15px;color:var(--soft);margin:10px 0}
  .lookup,.cancel{width:100%;border:0;min-height:44px;background:var(--accentSoft);color:var(--accent);border-radius:14px;font-weight:600}
  .cancel{background:var(--paper2);color:var(--ink);margin-top:10px}
</style>
