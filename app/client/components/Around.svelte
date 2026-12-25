<script lang="ts">
  import { untrack } from "svelte";
  import { t, T, locale } from "../../shared/i18n";
  import { eighth } from "../../shared/point";
  import { around, look } from "../lib/around.svelte"; import { s } from "../lib/state.svelte"; import * as A from "../lib/actions"; import * as N from "../lib/native";
  import Photos from "./Photos.svelte";
  const id = $derived(s.place!.id), weather = $derived(s.weather);
  $effect(() => { id; const w = weather; return untrack(() => look(s.place!, A.now(), w)); });
  const h = (m: number) => A.height(Math.round(m / 50) * 50), dir = (d: number) => t("dir." + eighth(d));
  /** One fact is a word for it, the fact, and what else belongs to it. */
  const facts = $derived.by(() => {
    const out: { k: string; v: string; more?: string; wide?: boolean }[] = [], { lie, air, sun, ground, where } = around;
    if (lie) out.push({ k: t("point.height"), v: A.height(Math.round(Number(s.details?.ele) || lie.e)), more: lie.slope < 3 ? t("point.flat") : t("point.slope", { n: Math.round(lie.slope), d: dir(lie.facing) }) });
    if (air) {
      out.push({ k: around.hour === null ? t("point.air") : t("point.airAt", { t: A.hourText(around.hour) }), v: `${air.temp}° ${t("sky." + air.sky)}`, more: t("point.feels", { n: air.feels, h: air.humid }) });
      const c = air.cloud, sight = air.sight !== null && air.sight < 10000 ? t("point.sight", { d: A.meters(air.sight) }) : "";
      out.push({ k: t("point.clouds"), v: !c ? t("point.noCloud") : c.how === "in" ? t("point.in") : c.how === "over" ? t("point.over", { h: h(c.base) }) : t("point.under"), more: [!c ? "" : c.how === "in" ? t("point.inTo", { a: h(c.base), b: h(c.top) }) : c.how === "over" ? t("point.overBy", { n: h(c.base - (lie?.e ?? 0)) }) : t("point.underTo", { h: h(c.top) }), sight].filter(Boolean).join(", ") });
      out.push({ k: t("point.wind"), v: `${air.wind} km/h`, more: t("point.gusts", { d: dir(air.from), n: air.gusts }) });
      out.push({ k: t("point.snow"), v: air.snow && air.snow >= .01 ? t("point.cm", { n: Math.round(air.snow * 100) }) : t("point.noSnow"), more: air.melt > 0 ? t("point.falls", { h: h(air.melt) }) : "" });
    }
    if (sun) out.push({ k: t("point.sun"), v: sun.length ? sun.slice(0, 3).map(x => t("point.span", { a: A.clock(x[0]), b: A.clock(x[1]) })).join(", ") : t("point.noSun"), more: t("point.behind"), wide: sun.length > 1 });
    const kinds = ground?.kinds.map(k => (T["ground." + k] ? t("ground." + k) : "")).filter(Boolean) ?? [];
    if (kinds.length || ground?.parks.length) out.push({ k: t("point.ground"), v: kinds.join(", ") || ground!.parks[0], more: kinds.length ? ground!.parks.join(", ") : "" });
    if (where) out.push({ k: t("point.where"), v: where.way || where.area, more: where.way ? where.area : "", wide: true });
    return out;
  });
  /** A number keeps its unit on its line. */
  const tied = (x: string) => x.replace(/(\d) (?=(m|km|km\/h|%|cm)(\W|$))/g, "$1\u00a0");
  const day = (d: string) => new Date(d + "T12:00").toLocaleDateString(locale(), { weekday: "short" });
</script>
<Photos />
{#if facts.length}<h2>{t("point.title")}</h2><dl>{#each facts as f (f.k)}<div class:wide={f.wide}><dt>{f.k}</dt><dd>{f.v}{#if f.more}<small>{tied(f.more)}</small>{/if}</dd></div>{/each}</dl>{/if}
{#if around.days.length}<h2>{t("point.days")}</h2><div class="days">{#each around.days as d}<div><b>{day(d.day)}</b><span>{t("sky." + d.sky)}</span><span class="deg">{d.max}° <i>{d.min}°</i></span><small>{d.snow ? `${d.snow} cm ❄` : `${d.rain} mm`}</small></div>{/each}</div>{/if}
{#if around.cams.length}<h2>{t("cam.title")}</h2>{#each around.cams as c}<button class="read" onclick={() => N.openUrl(c.url)}><span>{c.name || t("cam.one")}<small>{[c.looks === null ? "" : t("cam.looks", { d: dir(c.looks) }), c.host].filter(Boolean).join(", ")}</small></span><small>{A.meters(c.m)}</small></button>{/each}{/if}
{#if around.articles.length}<h2>{t("point.read")}</h2>{#each around.articles as a}<button class="read" onclick={() => N.openUrl(a.url)}><span>{a.title}</span><small>{A.meters(a.m)}</small></button>{/each}{/if}
<style>
  h2{margin:16px 3px 8px}
  dl{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0}dl div{background:var(--paper2);border-radius:14px;padding:10px 13px;min-width:0}.wide{grid-column:1/-1}dt{color:var(--soft);font-size:13px}dd{margin:1px 0 0;font-size:16px;font-weight:600;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}small{display:block;font-weight:400;font-size:13px;line-height:1.35;color:var(--soft)}
  .days{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.days div{background:var(--paper2);border-radius:14px;padding:9px 6px;display:grid;justify-items:center;gap:2px;font-size:13.5px;text-align:center;font-variant-numeric:tabular-nums}.days span{color:var(--soft)}.days .deg{color:var(--ink);font-weight:600;font-size:15px}.days i{font-style:normal;font-weight:400;color:var(--soft)}
  .read{display:flex;justify-content:space-between;align-items:baseline;gap:14px;width:100%;border:0;border-bottom:1px solid var(--line);background:none;padding:11px 3px;text-align:left;font-size:16px;color:var(--ink)}.read>small{white-space:nowrap}
</style>
