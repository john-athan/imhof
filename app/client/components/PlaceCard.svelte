<script lang="ts">
  import { t, locale } from "../../shared/i18n";
  import Icon from "./Icon.svelte"; import { s, isSaved, toggleSaved, keep, toast } from "../lib/state.svelte"; import * as A from "../lib/actions"; import * as N from "../lib/native"; import { stateAt, week } from "../../shared/hours"; import { modeColor } from "../../shared/routes"; import Around from "./Around.svelte";
  const p = $derived(s.place!), d = $derived(s.details), now = new Date();
  const st = $derived(d?.hours ? stateAt(d.hours, now) : null), days = $derived(d?.hours ? week(d.hours, now) : null);
  let openHours = $state(false), more = $state(false), noPic = $state(false);
  $effect(() => { p.id; openHours = false; more = false; noPic = false; });
  const when = (x: Date | null) => !x ? "" : x.toDateString() === now.toDateString() ? A.clock(x) : `${x.toLocaleDateString(locale(), { weekday: "short" })} ${A.clock(x)}`;
  const facts = $derived([d?.cuisine && d.cuisine.replaceAll("_", " ").split(";").join(", "), d?.diet?.join(", "), d?.outdoor && t("outdoor"), d?.wheelchair === "yes" && t("wheelchair"), d?.wheelchair === "limited" && t("wheelchairLimited"), d?.fee === "no" && t("free"), d?.stars && t("stars", { n: d.stars }), d?.capacity && t("seats", { n: d.capacity }), d?.operator].filter(Boolean) as string[]);
  const coords = $derived(`${p.at[1].toFixed(5)}, ${p.at[0].toFixed(5)}`), address = $derived([p.address, d?.address].find(a => a && a !== coords));
  const setAs = (k: "home" | "work") => { s[k] = JSON.parse(JSON.stringify(p)); keep(k, s[k]); toast(k === "home" ? t("setHomeToast") : t("setWorkToast")); };
</script>
<div class="acts">
  <button class="main" onclick={() => A.routeTo(p)}><Icon name="go" size={20} />{t("route")}</button>
  <button class:on={isSaved(p)} aria-label={isSaved(p) ? t("unsave") : t("save")} onclick={() => toggleSaved(p)}><Icon name="star" /></button>
  {#if d?.phone}<button aria-label={t("call")} onclick={() => N.openUrl("tel:" + d!.phone!.replace(/[^+\d]/g, ""))}><Icon name="phone" /></button>{/if}
  {#if d?.website}<button aria-label={t("website")} onclick={() => N.openUrl(d!.website!)}><Icon name="web" /></button>{/if}
  <button aria-label={t("share")} onclick={() => A.shareplace(p)}><Icon name="share" /></button>
</div>
{#if d?.image && !noPic}<button class="pic" aria-label={t("commonsPic")} onclick={() => N.openUrl(d!.imageCredit!)}><img src={d.image} alt={p.name} onerror={() => (noPic = true)} /><small>Wikimedia Commons</small></button>{/if}
{#if d?.hours}
  <button class="line" onclick={() => (openHours = !openHours)}><Icon name="clock" /><span>{#if st}<b class:good={st.open} class:bad={!st.open}>{st.open ? (st.soon ? t("closesSoon") : t("open")) : st.soon ? t("opensSoon") : t("closed")}</b>{st.until ? ` ${st.open ? t("until") : st.soon ? t("at") : t("opens")} ${when(st.until)}` : st.open ? ` ${t("allDay")}` : ""}{:else}{d.hours}{/if}</span></button>
  {#if openHours && days}<table>{#each days as w}<tbody><tr class:today={w.today}><td>{w.day}</td><td>{w.text}</td></tr></tbody>{/each}</table>{/if}
{/if}
{#if s.departures}
  <h2>{t("departures")}</h2>
  {#each s.departures.list.filter(x => x.at > Date.now() - 30000) as x}<div class="dep" class:gone={x.cancelled}><span class="ln" style:background={x.color ?? modeColor(x.mode)} style:color={x.textColor ?? "#fff"}>{x.line}</span><span class="to">{x.to}{#if x.track}<small>{["BUS", "TRAM", "COACH"].includes(x.mode) ? t("gate") : t("track")} {x.track}</small>{/if}</span><span class="at">{#if x.cancelled}{t("cancelled")}{:else}{x.at - Date.now() < 3600000 ? `${Math.max(0, Math.round((x.at - Date.now()) / 60000))} ${t("unit_min")}` : A.clock(x.at)}{#if x.live}<small class:late={x.at - x.planned > 59000}>{x.at - x.planned > 59000 ? `+${Math.round((x.at - x.planned) / 60000)}` : t("onTime")}</small>{/if}{/if}</span></div>{/each}
{/if}
{#if d?.text}<p class="story" class:more>{d.text}</p><div class="sub">{#if d.text.length > 180 && !more}<button onclick={() => (more = true)}>{t("more")}</button>{/if}{#if d.wiki}<button onclick={() => N.openUrl(d!.wiki!)}>{t("wikipedia")}</button>{/if}</div>{/if}
{#if facts.length}<p class="facts">{#each facts as f}<span>{f}</span>{/each}</p>{/if}
<div class="line"><Icon name="pin" /><span>{#if address}{address}<small>{coords}</small>{:else}{coords}{/if}</span></div>
{#if s.sharedPin}
  <p class="note">{t("point.sharedPrivacy")}</p>
  <div class="sub"><button onclick={() => s.sharedPin = false}>{t("point.loadShared")}</button></div>
{:else}
  <Around />
{/if}
{#if s.detailsLoading && p.osm}<p class="note">{t("loadingDetails")}</p>{/if}
<div class="sub wide"><button onclick={() => setAs("home")}>{t("setHome")}</button><button onclick={() => setAs("work")}>{t("setWork")}</button><button onclick={A.park}>{t("parkedHere")}</button></div>
<style>
  .acts{display:flex;gap:8px;margin:2px 0 14px}.acts button{height:48px;min-width:48px;border-radius:15px;border:0;background:var(--paper2);display:grid;place-items:center;color:var(--ink)}.acts .main{flex:1;display:flex;align-items:center;justify-content:center;gap:9px;background:var(--accent);color:var(--onAccent);font-weight:600;font-size:17px}.acts .on{background:var(--accentSoft);color:var(--accent)}.acts .on :global(svg){fill:currentColor}
  .pic{display:block;position:relative;width:100%;border:0;padding:0;margin:0 0 12px;border-radius:16px;overflow:hidden;background:var(--paper2)}.pic img{display:block;width:100%;height:190px;object-fit:cover}.pic small{position:absolute;right:8px;bottom:7px;color:#fff;font-size:11px;text-shadow:0 0 5px #000a,0 1px 2px #000}
  .line{display:flex;gap:14px;align-items:flex-start;width:100%;text-align:left;border:0;background:none;padding:10px 3px;font-size:16px;color:var(--ink)}.line :global(svg){color:var(--soft)}.line small{display:block;color:var(--soft);font-size:14px;font-variant-numeric:tabular-nums}
  .good{color:var(--good)}.bad{color:var(--bad)}b{font-weight:600}
  table{margin:0 0 8px 39px;font-size:15px;border-spacing:0}td{padding:3px 22px 3px 0;color:var(--soft);font-variant-numeric:tabular-nums}.today td{color:var(--ink);font-weight:600}
  .story{margin:4px 3px 4px;line-height:1.5;font-size:16px;display:-webkit-box;-webkit-line-clamp:4;line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}.story.more{display:block}
  .sub{display:flex;gap:18px;margin:0 3px 10px}.sub button{border:0;background:none;padding:6px 0;color:var(--accent);font-weight:600;font-size:15px}.sub.wide{border-top:1px solid var(--line);margin-top:10px;padding-top:8px}
  .facts{display:flex;flex-wrap:wrap;gap:7px;margin:8px 0}.facts span{background:var(--paper2);border-radius:9px;padding:4px 10px;font-size:14px;color:var(--soft)}
  .dep{display:flex;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}.dep.gone{opacity:.5}.dep.gone .to{text-decoration:line-through}.ln{min-width:46px;text-align:center;border-radius:7px;padding:3px 7px;font-weight:700;font-size:14px}.to{flex:1;min-width:0;font-weight:500}.to small,.at small{display:block;color:var(--soft);font-size:13px;font-weight:400}.at{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}.at small{color:var(--good)}.at .late{color:var(--bad)}
</style>
