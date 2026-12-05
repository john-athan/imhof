<script lang="ts">
  import { t, locale } from "../../shared/i18n";
  import Icon from "./Icon.svelte"; import { s } from "../lib/state.svelte"; import * as A from "../lib/actions"; import * as C from "../map/controller"; import { arrow } from "../../shared/nav"; import { modeName, modeColor } from "../../shared/routes";
  const r = $derived(s.routes[s.chosen]); let open = $state<number | null>(null);
</script>
{#if r?.legs}
  {#each r.legs as l, i}
    <div class="leg"><span class="time">{A.clock(l.start)}{#if l.live && l.start - l.plannedStart > 59000}<small>+{Math.round((l.start - l.plannedStart) / 60000)}</small>{/if}</span><span class="bar" style:background={l.mode === "WALK" ? "none" : l.color ?? modeColor(l.mode)} class:walk={l.mode === "WALK"}></span>
      <div class="what"><b>{l.from}</b>{#if l.track && l.mode !== "WALK"}<small>{["BUS", "TRAM", "COACH"].includes(l.mode) ? t("gate") : t("track")} {l.track}</small>{/if}
        {#if l.mode === "WALK"}<p><Icon name="pedestrian" size={18} />{t("walkFor", { t: A.minutes((l.end - l.start) / 1000) })}{l.distance ? `, ${A.meters(l.distance)}` : ""}</p>
        {:else}<p><span class="ln" style:background={l.color ?? modeColor(l.mode)} style:color={l.textColor ?? "#fff"}>{l.line ?? modeName(l.mode)}</span>{l.headsign ? t("tripTo", { x: l.headsign }) : modeName(l.mode)}</p>{#if l.cancelled}<p class="bad">{t("tripCancelled")}</p>{/if}{#if l.stops.length}<button onclick={() => (open = open === i ? null : i)}>{l.stops.length === 1 ? t("stop1", { t: A.minutes((l.end - l.start) / 1000) }) : t("stopsN", { n: l.stops.length, t: A.minutes((l.end - l.start) / 1000) })}</button>{#if open === i}{#each l.stops as x}<p class="mid"><span>{A.clock(x.at)}</span>{x.name}</p>{/each}{/if}{/if}{/if}</div></div>
  {/each}
  <div class="leg"><span class="time">{A.clock(r.end!)}</span><span class="bar end"></span><div class="what"><b>{s.stops[s.stops.length - 1].place?.name ?? t("destination")}</b></div></div>
{:else if r}
  {#each r.steps as st, i}<button class="step" onclick={() => { s.detent = "half"; C.show(r.line[st.at], 17); }}><Icon name={arrow(st.type)} size={26} /><span><b>{st.text}</b>{#if st.length > 5 && i < r.steps.length - 1}<small>{A.meters(st.length)}</small>{/if}</span></button>{/each}
{/if}
<style>
  .leg{display:grid;grid-template-columns:52px 14px 1fr;gap:10px;min-height:56px}.time{font-weight:600;font-variant-numeric:tabular-nums;text-align:right}.time small{display:block;color:var(--bad);font-size:13px}.bar{width:8px;border-radius:4px;margin:5px auto -3px}.bar.walk{border-left:4px dotted var(--soft);width:0}.bar.end{height:10px;width:10px;border-radius:50%;background:var(--accent)}.what{padding-bottom:16px}.what b{font-weight:600}.what small{color:var(--soft);margin-left:8px}.what p{display:flex;gap:8px;align-items:center;margin:5px 0;color:var(--soft)}.what .bad{color:var(--bad)}.ln{border-radius:6px;padding:2px 8px;font-weight:700;font-size:14px}.what button{border:0;background:none;padding:5px 0;color:var(--accent);font-weight:600}.what .mid{font-size:15px}.mid span{font-variant-numeric:tabular-nums}
  .step{display:flex;gap:16px;align-items:center;width:100%;border:0;background:none;text-align:left;padding:11px 4px;border-bottom:1px solid var(--line)}.step b{display:block;font-weight:500;font-size:16px}.step small{color:var(--soft);font-size:14px}.step :global(svg){color:var(--accent)}
</style>
