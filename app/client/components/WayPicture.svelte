<script lang="ts">
  // A walk at a glance: its picture (shared/picture.ts), the photos taken along it, and all the numbers for those who want to read them.
  import { untrack, type Snippet } from "svelte";
  import { t } from "../../shared/i18n";
  import { pace, type Ahead, type Profile } from "../../shared/ahead"; import { lengths, snap, type Pt } from "../../shared/geo"; import { PALETTES } from "../../shared/light"; import { picture, type Scene } from "../../shared/picture"; import { climb, type Route } from "../../shared/routes"; import type { Place } from "../../shared/places";
  import Photos from "./Photos.svelte"; import Conditions from "./Conditions.svelte";
  import { s } from "../lib/state.svelte"; import * as A from "../lib/actions"; import { lookAlong } from "../lib/around.svelte";
  let { route, goals = [], drive = 0, trail = null, children }: { route: Route; goals?: Place[]; drive?: number; trail?: Scene["trail"]; children?: Snippet } = $props();
  const line = $derived($state.snapshot(route.line) as Pt[]);
  $effect(() => { const l = line; return untrack(() => lookAlong(l)); });
  const p = $derived(s.profile && s.profile.length > 1 ? ($state.snapshot(s.profile) as Profile) : null), c = $derived(p && climb(p)), day = $derived($state.snapshot(s.day) as typeof s.day), ahead = $derived(Array.isArray(s.ahead) ? ($state.snapshot(s.ahead) as Ahead[]) : null);
  const svg = $derived.by(() => {
    if (!p || !c || !day) return ""; const len = lengths(line), own = $state.snapshot(route.tempo);
    return picture({ profile: p, times: pace(p, route.time, true, own).map(x => day.from + x * 1000), at: line[line.length >> 1], ahead, day, up: c.up, down: c.down, length: route.length, goals: goals.map(g => ({ m: snap(line, len, $state.snapshot(g.at) as Pt).along, name: g.name })), drive, trail, look: PALETTES[s.light] });
  });
</script>
{#if svg && c}<figure role="img" aria-label={[t("profileLabel", { up: c.up, down: c.down }), A.aheadText()].filter(Boolean).join(". ")}>{@html svg}</figure>{/if}
{#if !ahead && A.aheadText()}<p class="note">{A.aheadText()}</p>{/if}
<Photos way />
<details><summary>{t("pic.all")}</summary>
  {#if ahead}<p>{A.aheadText()}<small>{A.aheadNote()}</small></p>{/if}
  {@render children?.()}
  <Conditions />
</details>
<style>
  figure{margin:12px 0 10px;border-radius:16px;overflow:hidden}figure :global(svg){display:block;font-variant-numeric:tabular-nums}
  details{margin:12px 0 4px}summary{background:var(--paper2);border-radius:12px;padding:12px 16px;font-weight:600;cursor:pointer}details p{margin:10px 3px 0;font-size:15px}small{display:block;color:var(--soft);font-size:13px;padding-top:2px}
</style>
