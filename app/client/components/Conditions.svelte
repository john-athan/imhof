<script lang="ts">
  // What the way has in store, from the least to the most: `brief` as a card under the current weather, else as a table in the panel.
  import { t, lang } from "../../shared/i18n";
  import { span } from "../../shared/ahead"; import { nightly } from "../../shared/daylight"; import { edge } from "../../shared/hike"; import { nightShort, uvWord } from "../lib/daylight";
  import { s } from "../lib/state.svelte"; import * as A from "../lib/actions";
  let { brief = false }: { brief?: boolean } = $props();
  const w = $derived(Array.isArray(s.ahead) && s.profile && s.profile.length > 1 ? span($state.snapshot(s.ahead) as typeof s.ahead, $state.snapshot(s.profile) as [number, number][]) : null);
  const r0 = (n: number) => Math.round(n) || 0, h = (m: number) => A.height(Math.round(m / 50) * 50), num = (m: number) => A.height(Math.round(m)).replace(/ m$/, "");
  const range = (a: string | number, b: string | number, unit: string, same = a === b) => (same ? `${b}${unit}` : t("way.range", { a, b: `${b}${unit}` }));
  const some = (n: number, unit: string) => (n < 1 ? t("way.trace", { n: `1 ${unit}` }) : `${Math.round(n)} ${unit}`);
  const few = (n: number, unit: string) => (n < 1 ? `<1 ${unit}` : `${Math.round(n)} ${unit}`);
  const temp = $derived(w ? range(`${r0(w.temp[0])}°`, r0(w.temp[1]), "°", r0(w.temp[0]) === r0(w.temp[1])) : ""), high = $derived(w ? range(num(w.e[0]), num(w.e[1]), " m") : ""), cloud = $derived(w ? Math.round(w.cloud * 100) : 0);
  const facts = $derived.by(() => {
    const out: { k: string; v: string; more?: string }[] = []; if (!w) return out; const wet = w.wet ? t("way.when", { a: A.clock(w.wet[0]), b: A.clock(w.wet[1]), n: w.most.toFixed(1).replace(".", lang() === "de" ? "," : ".") }) : "";
    out.push({ k: t("way.temp"), v: temp, more: t("way.feels", { n: r0(w.feels) }) }, { k: t("way.height"), v: high });
    out.push({ k: t("way.rain"), v: w.rain > 0 ? some(w.rain, "mm") : t("way.dry"), more: w.rain > 0 ? wet : "" }, { k: t("way.snow"), v: w.snow > 0 ? some(w.snow, "cm") : t("way.dry"), more: w.snow > 0 && !(w.rain > 0) ? wet : "" });
    out.push({ k: t("way.clouds"), v: cloud ? t("way.in", { n: cloud }) : w.base ? t("way.above") : t("way.clear"), more: w.base ? t("way.base", { h: h(w.base) }) : "" });
    if (w.sight) out.push({ k: t("way.sight"), v: range(A.meters(w.sight[0]), A.meters(w.sight[1]), "") });
    out.push({ k: t("way.wind"), v: range(r0(w.wind[0]), r0(w.wind[1]), " km/h"), more: t("way.gusts", { n: r0(w.gusts.most), t: A.clock(w.gusts.at) }) });
    if (w.lying[1] >= .01) out.push({ k: t("way.lying"), v: range(r0(w.lying[0] * 100), r0(w.lying[1] * 100), " cm") });
    return out;
  });
  /** Sun, Moon and UV: known without a forecast, too. */
  const heaven = $derived.by(() => {
    const d = s.day, at = s.routes[s.chosen]?.line[0], out: { k: string; v: string; more?: string }[] = []; if (!d || !at) return out; const a = edge(new Date(d.from), at, false), b = edge(new Date(d.from), at, true), long = A.minutes(Math.round((d.sunny ?? 0) / 300000) * 300);
    out.push({ k: t("way.sun"), v: a && b ? t("way.range", { a: A.clock(a), b: A.clock(b) }) : t(d.down ? "way.noSun" : "way.allSun"), more: d.sunny === null || d.down >= d.to - d.from - 1000 ? "" : d.sunny < 150000 ? t("way.shade") : t("way.sunny", { d: long }) });
    if (d.moon) out.push({ k: t("way.moon"), v: t("way.lit", { n: Math.round(d.moon.lit * 100) }), more: d.moon.up ? t("way.moonUp", { a: A.clock(d.moon.up[0]), b: A.clock(d.moon.up[1]) }) : t("way.moonDown") });
    const uv = w?.uv ?? d.uv; if (d.uv.most > 0) out.push({ k: t("way.uv"), v: uvWord(uv.most), more: uv.most < .5 ? "" : t(w?.uv ? "way.uvAt" : "way.uvClear", { t: A.clock(uv.at) }) }); return out;
  });
  const show = () => { s.detent = "full"; setTimeout(() => { const el = document.querySelector("#way"); el?.closest("details")?.setAttribute("open", ""); el?.scrollIntoView({ block: "start", behavior: "smooth" }); }, 320); };
</script>
{#if w && brief}<button class="brief" aria-label={t("way.more")} onclick={show}><span>{temp}</span><span>{high}</span>{#if w.rain > 0 || w.snow > 0}<span>{[w.rain > 0 && `☂ ${few(w.rain, "mm")}`, w.snow > 0 && `❄ ${few(w.snow, "cm")}`].filter(Boolean).join("  ")}</span>{/if}{#if cloud}<span>{t("way.inShort", { n: cloud })}</span>{/if}<span>{t("way.gustsShort", { n: r0(w.gusts.most) })}</span>{#if s.day && nightly(s.day)}<span>☾ {nightShort(s.day)}</span>{/if}{#if w.uv && s.day && w.uv.most >= 2.5}<span>UV {Math.round(w.uv.most)}</span>{/if}</button>
{:else if !brief && (w || heaven.length)}<section id="way"><h2>{t("way.title")}</h2><dl>{#each [...facts, ...heaven] as f (f.k)}<div><dt>{f.k}</dt><dd>{f.v}{#if f.more}<small>{f.more}</small>{/if}</dd></div>{/each}</dl></section>{/if}
<style>
  h2{margin:16px 3px 8px}dl{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0}dl div{background:var(--paper2);border-radius:14px;padding:10px 13px;min-width:0}dt{color:var(--soft);font-size:13px}dd{margin:1px 0 0;font-size:16px;font-weight:600;font-variant-numeric:tabular-nums}small{display:block;font-weight:400;font-size:13px;line-height:1.35;color:var(--soft)}
  .brief{display:grid;justify-items:end;border:0;border-radius:18px;background:var(--paper);color:var(--ink);box-shadow:0 2px 14px rgb(var(--shadow)/.2);padding:8px 14px 9px;font-size:13px;line-height:1.35;font-weight:600;font-variant-numeric:tabular-nums}.brief span{white-space:nowrap}
</style>
