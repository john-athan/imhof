<script lang="ts">
  import { t } from "../../shared/i18n";
  import Icon from "./Icon.svelte"; import { away } from "../lib/actions"; import { groupOf, POI_GROUPS } from "../map/style"; import type { Place } from "../../shared/places";
  let { p, onpick, icon = "", right = "" }: { p: Place; onpick: () => void; icon?: string; right?: string } = $props();
  const cls = $derived(p.value ?? ""), color = $derived(icon ? "var(--soft)" : p.key === "place" || p.key === "boundary" ? "var(--soft)" : POI_GROUPS[p.key === "shop" && groupOf(cls) === "amt" ? "laden" : groupOf(cls)]?.color ?? "var(--soft)");
</script>
<button class="row" onclick={onpick}>
  <span class="badge" style:background={icon ? "var(--paper2)" : color} class:plain={!!icon}>{#if icon}<Icon name={icon} size={19} />{:else}<Icon maki name={p.key === "place" ? "city" : p.key === "highway" ? "car" : p.kind === t("kind.address") ? "home" : p.key === "shop" ? (cls === "bakery" ? "bakery" : cls === "supermarket" ? "grocery" : "shop") : cls || "marker"} size={15} />{/if}</span>
  <span class="t"><b>{p.name}</b><small>{[p.kind, p.address].filter(Boolean).join(", ")}</small></span>
  <span class="r">{right || away(p)}</span>
</button>
<style>
  .row{display:flex;gap:13px;align-items:center;width:100%;text-align:left;background:none;border:0;padding:10px 0;border-radius:12px}
  .badge{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#fff;flex:none}.badge.plain{color:var(--ink)}
  .t{min-width:0;flex:1}.t b{display:block;font-weight:600;font-size:16px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.t small{display:block;color:var(--soft);font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .r{color:var(--soft);font-size:14px;white-space:nowrap;font-variant-numeric:tabular-nums}
</style>
