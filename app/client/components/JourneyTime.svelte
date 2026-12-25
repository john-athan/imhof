<script lang="ts">
  import { onMount } from "svelte";
  import { t, locale } from "../../shared/i18n";
  import { anzeiger, leaveFor } from "../../shared/journey";
  import { pace } from "../../shared/ahead";
  import type { Route } from "../../shared/routes";
  import { s } from "../lib/state.svelte";
  import { plan } from "../lib/actions";
  import { openUrl } from "../lib/native";
  import Icon from "./Icon.svelte";

  let { route }: { route?: Route } = $props();
  let now = $state(Date.now());
  onMount(() => { const timer = setInterval(() => now = Date.now(), 15000); return () => clearInterval(timer); });
  const format = (at:number) => new Date(at).toLocaleString(locale(), { weekday:"short", hour:"2-digit", minute:"2-digit" });
  const board = $derived(route && anzeiger(route, now));
  const advice = $derived.by(() => {
    if (!route || !s.arrival) return null;
    if (s.profile && s.profile.length > 1 && route.mode === "pedestrian") {
      const seconds = pace(s.profile, route.time, true).at(-1)!;
      return leaveFor({...route,time:Math.max(route.time,seconds)}, s.arrival, now);
    }
    return leaveFor(route, s.arrival, now);
  });
  function check() {
    const link = route && anzeiger(route, Date.now());
    if (link) openUrl(link.href);
    else now = Date.now();
  }
</script>

{#if s.arrival}
  <div class="advice" role="status">
    <span>
      {t("trip.arrival", {time:format(s.arrival)})}
      {#if advice?.kind === "leave"}
        <b>{t("trip.leave",{time:format(advice.at)})}</b>
        <small>{t("trip.estimate")}</small>
      {:else if advice}<b>{t("trip." + advice.kind)}</b>{/if}
    </span>
    <button aria-label={t("trip.clear")} onclick={() => { s.arrival = null; plan(); }}><Icon name="close" size={18} /></button>
  </div>
{/if}
{#if board}
  <button class="board" onclick={check}>
    {t("trip.board")} ↗
    <small>{t("trip.send", {from:board.from,to:board.to,at:board.at})}</small>
  </button>
{/if}
<style>
  .advice,.board{padding:10px 12px;width:100%;font-size:15px;background:var(--paper2);border-radius:14px;margin:6px 0 10px;overflow-wrap:anywhere}
  .advice{display:flex;justify-content:space-between;align-items:center}
  .advice button{flex:none;padding:12px;display:grid;place-items:center}
  b,small{display:block}b{font-size:17px}
  button{border:0;background:none;color:var(--accent)}
  .board{font-weight:600;text-align:left;background:var(--accentSoft)}
  small{font-size:14px;font-weight:400;color:var(--soft)}
</style>
