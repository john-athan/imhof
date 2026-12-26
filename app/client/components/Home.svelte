<script lang="ts">
  import { t, locale } from "../../shared/i18n";
  import Icon from "./Icon.svelte"; import Row from "./Row.svelte"; import { s, go } from "../lib/state.svelte"; import * as A from "../lib/actions"; import { CATEGORIES, categoryName } from "../../shared/names";
  const list = $derived(s.query.trim().length > 1 ? s.found : []);
</script>
{#if s.typing && s.query.trim().length > 1}
  {#each list as p (p.id)}<Row {p} onpick={() => A.open(p)} />{/each}
  {#if s.searchError}<p class="note">{s.searchError}</p>{/if}
{:else}
  {#if s.editing === null}
    <div class="chips" data-nodrag><button class="chip hike" onclick={() => go("hike", "full")}><span><Icon name="mountain" size={17} /></span>{t("hike.title")}</button>{#each CATEGORIES as c (c.id)}<button class="chip" onclick={() => A.browse(c.id)}><span style:background={c.color}><Icon maki name={c.icon} size={13} /></span>{categoryName(c.id)}</button>{/each}</div>
  {:else}<Row p={{ id: "me", name: t("me"), kind: s.fix ? t("meAcc", { m: A.meters(s.fix.acc) }) : t("meWait"), address: "", at: s.fix?.at ?? [0, 0] }} icon="locate" right=" " onpick={() => A.setStop(s.editing!, "me")} />{/if}
  {#if s.home || s.work || s.parked}
    <div class="quick">
      {#each [[s.home, "home", t("quick.home")], [s.work, "work", t("quick.work")], [s.parked, "auto", t("quick.parked")]] as [p, icon, name]}{#if p}<button onclick={() => (s.editing !== null ? A.setStop(s.editing, p as any) : A.routeTo(p as any))}><Icon name={icon as string} size={20} /><span><b>{name}</b><small>{A.away(p as any) || (p as any).address}</small></span></button>{/if}{/each}
    </div>
  {/if}
  {#if s.recent.length}<h2>{t("recent")}</h2>{#each s.recent as p (p.id)}<Row {p} icon="clock" onpick={() => A.open(p)} />{/each}
  {:else if s.editing === null}<p class="note">{t("homeHint")}</p>{/if}
  {#if s.editing === null}<button class="link" onclick={() => go("areas", "half")}><Icon name="down" size={19} />{t("offlineMaps")}</button><button class="link" onclick={() => go("about", "half")}><Icon name="leaf" size={19} />{t("dataFrom")}</button>{/if}
{/if}
<style>
  .chips{display:flex;gap:8px;overflow-x:auto;margin:0 -16px 10px;padding:0 16px 4px;scrollbar-width:none}.chips::-webkit-scrollbar{display:none}
  .chip{display:flex;align-items:center;gap:8px;white-space:nowrap;border:0;background:var(--paper2);border-radius:999px;padding:6px 14px 6px 6px;font-weight:500;font-size:15px;min-height:40px}.chip.hike{background:var(--accentSoft);color:var(--accent);font-weight:600}.chip.hike span{background:var(--accent);color:var(--onAccent)}.chip span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;color:#fff}
  .quick{display:flex;gap:8px;margin:2px 0 8px}.quick button{flex:1;min-width:0;display:flex;gap:10px;align-items:center;text-align:left;border:0;border-radius:14px;background:var(--accentSoft);padding:11px 12px;color:var(--accent)}.quick b{display:block;font-weight:600;color:var(--ink);font-size:15px}.quick small{display:block;color:var(--soft);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.quick span{min-width:0}
  .link{display:flex;gap:13px;align-items:center;width:100%;border:0;background:none;padding:12px 7px;color:var(--soft);font-size:15px;text-align:left}
</style>
