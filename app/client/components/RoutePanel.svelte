<script lang="ts">
  import { t, locale } from "../../shared/i18n";
  import JourneyTime from "./JourneyTime.svelte";
  import Icon from "./Icon.svelte"; import Profile from "./Profile.svelte"; import WayPicture from "./WayPicture.svelte"; import Conditions from "./Conditions.svelte"; import { s, go, keep } from "../lib/state.svelte"; import * as A from "../lib/actions"; import { nightText, uvText } from "../lib/daylight"; import { span } from "../../shared/ahead"; import { climb, modeColor, type Mode, type Route } from "../../shared/routes";
  const MODES: Mode[] = ["auto", "transit", "bicycle", "pedestrian"];
  const r = $derived(s.routes[s.chosen]), c = $derived(s.profile ? climb(s.profile) : null);
  /** What the sky holds for a walk or a ride. Whoever leaves now for a short way sees for themselves that it is dark. */
  const warn = $derived.by(() => { const d = s.day; if (!d) return []; const w = Array.isArray(s.ahead) && s.profile && s.profile.length > 1 ? span($state.snapshot(s.ahead) as typeof s.ahead & any[], $state.snapshot(s.profile) as [number, number][]) : null, seen = !s.when && !s.arrival && d.rise !== null && d.to - d.from < 2700000; return [seen ? "" : nightText(d), uvText(w ? w.uv : d.uv, w?.lying[1] ?? 0)].filter(Boolean); });
  const label = (i: number) => s.stops[i].me ? t("me") : s.stops[i].place?.name ?? t("pickDest");
  const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const avoid = (k: "motorway" | "toll" | "ferry") => { s.avoid = { ...s.avoid, [k]: !s.avoid[k] }; keep("avoid", s.avoid); A.plan(); };
  const legs = (x: Route) => x.legs!.filter(l => l.mode !== "WALK" || l.end - l.start > 100000);
  const note = (x: Route, i: number) => [x.via ? t("via", { v: x.via }) : "", x.toll ? t("toll") : "", x.ferry ? t("ferry") : ""].filter(Boolean).join(", ") || (i ? t("otherRoute") : t("bestRoute"));
</script>
<div class="stops">
  <div class="rail">{#each s.stops as st, i}<button class="stop" class:last={i === s.stops.length - 1} class:empty={!st.me && !st.place} onclick={() => { s.editing = i; s.query = ""; s.found = []; s.typing = true; s.detent = "full"; }}><i></i><span>{label(i)}</span>{#if s.stops.length > 2 && i > 0 && i < s.stops.length - 1}<em role="button" tabindex="0" aria-label={t("dropStop")} onclick={e => { e.stopPropagation(); A.dropStop(i); }} onkeydown={e => e.key === "Enter" && A.dropStop(i)}><Icon name="close" size={17} /></em>{/if}</button>{/each}</div>
  <div class="side"><button aria-label={t("swapEnds")} onclick={A.swap}><Icon name="swap" size={20} /></button>{#if s.mode !== "transit" && s.stops.length < 6}<button aria-label={t("addStop")} onclick={A.addStop}><Icon name="plus" size={20} /></button>{/if}</div>
</div>
<div class="modes" role="tablist">{#each MODES as m}<button role="tab" aria-selected={s.mode === m} class:on={s.mode === m} onclick={() => A.setMode(m)}><Icon name={m} size={23} />{t("mode." + m)}</button>{/each}</div>
<JourneyTime route={r} />
{#if s.mode === "transit" && !s.arrival}
  <div class="when"><button class:on={!s.when} onclick={() => { s.when = null; s.arrive = false; A.plan(); }}>{t("now")}</button><button class:on={!!s.when && !s.arrive} onclick={() => { s.when ??= new Date(Date.now() + 600000); s.arrive = false; A.plan(); }}>{t("depart")}</button><button class:on={s.arrive} onclick={() => { s.when ??= new Date(Date.now() + 3600000); s.arrive = true; A.plan(); }}>{t("arrive")}</button>{#if s.when}<input type="datetime-local" value={day(s.when)} onchange={e => { const d = new Date(e.currentTarget.value); if (!isNaN(d.getTime())) { s.when = d; A.plan(); } }} />{/if}</div>
{:else if s.mode === "auto"}
  <div class="when">{#each ["motorway", "toll", "ferry"] as k}<button class:on={s.avoid[k as "toll"]} aria-pressed={!!s.avoid[k as "toll"]} onclick={() => avoid(k as "toll")}>{s.avoid[k as "toll"] ? t("without") : t("withh")} {t("avoid." + k)}</button>{/each}</div>
{:else if s.weather && !s.arrival}
  <div class="when"><button class:on={!s.when} onclick={() => A.leave(null)}>{t("now")}</button><button class:on={!!s.when} onclick={() => { if (!s.when) A.leave(new Date(Math.ceil((Date.now() + 1) / 3600000) * 3600000)); }}>{t("depart")}</button>{#if s.when}<input type="datetime-local" aria-label={t("depart")} value={day(s.when)} min={day(new Date())} max={day(new Date(Date.now() + 14 * 86400000))} onchange={e => { const d = new Date(e.currentTarget.value); if (!isNaN(d.getTime())) A.leave(d); }} />{/if}</div>
{/if}
{#if s.routing}<div class="wait"><span></span><span></span></div>
{:else if s.routeError}<p class="note">{s.routeError}</p><button class="ghost" onclick={A.plan}>{t("tryAgain")}</button>
{:else if s.mode === "transit"}
  {#each s.routes as x, i}<button class="trip" class:on={i === s.chosen} onclick={() => { if (i === s.chosen) go("steps", "full"); else A.choose(i); }}>
    <span class="hd"><b>{t("clockTo", { a: A.clock(x.start!), b: A.clock(x.end!) })}</b><span>{A.minutes(x.time)}</span></span>
    <span class="bar">{#each legs(x) as l}<i style:flex={Math.max(1, (l.end - l.start) / 60000)} style:background={l.mode === "WALK" ? "var(--line)" : l.color ?? modeColor(l.mode)} style:color={l.mode === "WALK" ? "var(--soft)" : l.textColor ?? "#fff"}>{l.mode === "WALK" ? "" : l.line}</i>{/each}</span>
    <small>{x.transfers ? (x.transfers === 1 ? t("transfer1") : t("transfers", { n: x.transfers })) : legs(x).some(l => l.mode !== "WALK") ? t("noTransfer") : t("onFoot")}{#if legs(x).some(l => l.cancelled)}, <em>{t("partlyCancelled")}</em>{:else if legs(x).some(l => l.live)}, {t("realTime")}{/if}</small>
  </button>{/each}
{:else if r}
  <div class="go"><button class="main" onclick={() => A.startGuide()}><Icon name="go" size={20} />{t("go")}</button><button aria-label={t("directions")} onclick={() => go("steps", "full")}><Icon name="list" /></button><button aria-label={t("testDrive")} onclick={() => A.startGuide(true)}><Icon name="play" /></button></div>
  {#each warn as x}<p class="warn">{x}</p>{/each}
  {#each s.routes as x, i}<button class="trip" class:on={i === s.chosen} onclick={() => A.choose(i)}><span class="hd"><b>{A.minutes(x.time)}</b><span>{A.meters(x.length)}</span></span><small>{note(x, i)}</small></button>{/each}
  <p class="src">{t(s.byMap ? "calcMap" : s.own ? "calcLocal" : "calcServer")}</p>
  {#if r.mode === "pedestrian"}<WayPicture route={r} />{:else if s.profile && c && r.mode !== "auto"}<Profile data={s.profile} up={c.up} down={c.down} ahead={Array.isArray(s.ahead) ? s.ahead : null} text={A.aheadText()} note={A.aheadNote()} />{:else if A.aheadText()}<p class="note">{A.aheadText()}</p>{/if}
{/if}
{#if r && !s.routing && r.mode !== "pedestrian"}<Conditions />{/if}
<style>
  .warn{background:var(--paper2);border-left:4px solid var(--bad);border-radius:4px 12px 12px 4px;padding:9px 12px;margin:6px 0 8px;font-size:15px}
  .src{color:var(--soft);font-size:13px;padding:6px 14px}
  .stops{display:flex;gap:6px;background:var(--paper2);border-radius:16px;padding:4px 4px 4px 0;margin-bottom:12px}.rail{flex:1;min-width:0}.stop{display:flex;align-items:center;gap:13px;width:100%;border:0;background:none;text-align:left;height:44px;padding:0 4px 0 16px;position:relative;font-size:16px;font-weight:500}.stop span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.stop.empty span{color:var(--soft)}
  .stop i{width:12px;height:12px;border-radius:50%;box-shadow:inset 0 0 0 3px var(--soft);flex:none}.stop.last i{background:var(--accent);box-shadow:none;border-radius:50% 50% 50% 0;transform:rotate(-45deg)}.stop:not(.last)::after{content:"";position:absolute;left:21px;top:31px;height:26px;border-left:2px dotted var(--soft);opacity:.6}.stop em{padding:10px;color:var(--soft)}
  .side{display:flex;flex-direction:column;justify-content:center}.side button{width:44px;height:44px;border:0;background:none;display:grid;place-items:center;color:var(--soft)}
  .modes{display:flex;gap:6px;margin-bottom:10px}.modes button{flex:1;border:0;background:none;border-radius:14px;padding:8px 0 7px;display:grid;justify-items:center;gap:3px;font-size:13px;font-weight:500;color:var(--soft)}.modes .on{background:var(--accentSoft);color:var(--accent);font-weight:600}
  .when{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:8px}.when button,.when input{border:0;background:var(--paper2);border-radius:10px;padding:8px 13px;font-size:14px;font-weight:500;color:var(--soft);min-height:38px}.when .on{background:var(--accentSoft);color:var(--accent)}
  .trip{display:block;width:100%;text-align:left;border:0;background:none;border-radius:14px;padding:11px 14px;margin:2px 0}.trip.on{background:var(--accentSoft)}.hd{display:flex;justify-content:space-between;align-items:baseline;font-size:15px;color:var(--soft);font-variant-numeric:tabular-nums}.hd b{font-size:20px;font-weight:600;color:var(--ink)}.trip small{color:var(--soft);font-size:14px}.trip em{color:var(--bad);font-style:normal}
  .bar{display:flex;gap:2px;margin:8px 0 6px;height:24px}.bar i{min-width:7px;border-radius:5px;display:grid;place-items:center;font-style:normal;font-weight:700;font-size:13px;overflow:hidden;white-space:nowrap}
  .go{display:flex;gap:8px;margin:4px 0 10px}.go button{height:52px;min-width:52px;border:0;border-radius:16px;background:var(--paper2);display:grid;place-items:center}.go .main{flex:1;display:flex;align-items:center;justify-content:center;gap:9px;background:var(--accent);color:var(--onAccent);font-size:18px;font-weight:600}
  .wait span{display:block;height:58px;border-radius:14px;background:var(--paper2);margin:6px 0;opacity:.8}.ghost{border:0;background:var(--paper2);border-radius:12px;padding:11px 16px;font-weight:600}
</style>
