<script lang="ts">
  // A hike for the time, the legs and the drive somebody has: the wishes, what was found, and one of them in detail.
  import { onMount } from "svelte";
  import { t, lang } from "../../shared/i18n";
  import Icon from "./Icon.svelte"; import Profile from "./Profile.svelte"; import Conditions from "./Conditions.svelte";
  import { s, toast } from "../lib/state.svelte"; import * as A from "../lib/actions"; import * as H from "../lib/hike"; import { center } from "../map/controller";
  import { between, nightShort, nightText, uvText } from "../lib/daylight"; import { span } from "../../shared/ahead";
  import { LEVELS, type Hike } from "../../shared/hike"; import { dist, type Pt } from "../../shared/geo";
  onMount(() => { H.draw(s.hikes.length > 0); });
  let clock = $state(Date.now()); onMount(() => { const x = setInterval(() => (clock = Date.now()), 30000); return () => clearInterval(x); });
  let edit = $state(!s.hikes.length && !s.hiking);
  const w = $derived(s.hikeWish), v = $derived(LEVELS[w.level]), here = $derived((s.fix?.at ?? center()) as Pt), start = $derived(H.leaving(here, new Date(clock))), later = $derived(!s.hikeWhen && start.getTime() > clock + 60000);
  const two = (n: number) => String(n).padStart(2, "0"), day = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
  const num = (n: number) => n.toFixed(1).replace(".", lang() === "de" ? "," : ".").replace(/[.,]0$/, ""), hours = (h: number) => A.minutes(h * 3600);
  const shape = (h: Hike) => t(h.loop > .6 ? "hike.loop" : h.loop > .25 ? "hike.partLoop" : "hike.same");
  const air = (h: Hike) => (h.sky && !H.old() ? h.sky : null);
  const short = (h: Hike) => { const a = air(h); return [a && a.snow >= 5 ? t("hike.snowShort", { n: a.snow }) : "", a && a.wet >= .5 ? (a.temp < 1 ? t("hike.freshShort", { n: Math.round(a.wet * .7) || 1 }) : t("hike.rainShort", { n: Math.round(a.wet) || 1 })) : "", nightShort(H.dayOf(h)), a && (a.uv ?? 0) >= 5.5 ? `UV ${Math.round(a.uv!)}` : ""].filter(Boolean).join(", "); };
  const p = $derived(s.picked), foot = $derived(p ? H.footAt(p) : 0), back = $derived(foot + (p?.time ?? 0) * 1000), uv = $derived.by(() => { const w = Array.isArray(s.ahead) && s.profile && s.profile.length > 1 ? span($state.snapshot(s.ahead) as typeof s.ahead & any[], $state.snapshot(s.profile) as [number, number][]) : null; return w ? { most: w.uv, lying: w.lying[1] } : { most: s.day?.uv ?? null, lying: 0 }; });
  const wished = $derived.by(() => { const at = start.getTime() + w.drive * 60000; return later ? "" : nightText(between(here, at, at + w.hours * 3600000), w.drive * 60); });
  const off = $derived(p && s.fix ? dist($state.snapshot(s.fix.at) as Pt, p.route.line[0]) : null), there = $derived(off !== null && off < 1500);
  const warn = $derived.by(() => { if (!p) return []; const a = air(p); return [nightText(s.day, p.park && !there ? p.drive : 0), uvText(uv.most, Math.max(uv.lying, (a?.snow ?? 0) / 100)), a && a.snow >= 10 ? t("hike.snow", { n: a.snow }) : "", a && a.code >= 95 ? t("hike.storm") : "", a && !Array.isArray(s.ahead) && a.wet >= 1 ? t("hike.rain", { n: Math.round(a.wet) }) : "", a && !Array.isArray(s.ahead) && a.gusts >= 60 ? t("hike.gusts", { n: a.gusts }) : ""].filter(Boolean); });
  const walk = () => { if (there) A.startGuide(); else toast(off === null ? t("noStart") : t("hike.farOff", { d: A.meters(off) })); };
</script>
{#if p}
  <p class="facts"><b>{A.minutes(Math.round(p.time / 300) * 300)}</b> {A.meters(p.route.length)}, {t("hike.up", { h: A.height(Math.round(p.up / 10) * 10) })}</p>
  <p class="soft">{t("hike.back", { a: A.hourText(foot), b: A.clock(back) })}</p>
  <div class="go">
    {#if p.park && !there}<button class="main" onclick={() => H.driveThere(p)}><Icon name="auto" size={22} />{t("hike.driveThere")}</button><button aria-label={t("hike.go")} onclick={walk}><Icon name="pedestrian" /></button>
    {:else}<button class="main" onclick={walk}><Icon name="go" size={20} />{t("hike.go")}</button>{#if p.park}<button aria-label={t("hike.driveBack")} onclick={() => H.driveBack(p)}><Icon name="auto" /></button>{/if}{/if}
    <button aria-label={t("testDrive")} onclick={() => A.startGuide(true)}><Icon name="play" /></button>
  </div>
  {#if !p.sac}<p class="warn">{t("hike.unknown")}</p>{/if}
  {#each warn as x}<p class="warn">{x}</p>{/each}
  {#if s.profile && s.profile.length > 1}<Profile data={s.profile} up={p.up} down={p.down} ahead={Array.isArray(s.ahead) ? s.ahead : null} text={A.aheadText()} note={A.aheadNote()} />{/if}
  <ul>
    <li>{shape(p)}{p.sac ? `, ${t("hike.grade", { n: p.sac })}: ${t("hike.s" + p.sac)}` : ""}</li>
    {#if p.sac || p.map}<li>{t("hike.trails", { n: Math.round(p.path * 100) })}, {t("hike.tar", { n: Math.round(p.paved * 100) })}</li>{/if}
    <li>{t("hike.highest", { h: A.height(p.top) })}</li>
    {#if p.park}<li>{t("hike.park", { x: [p.park.name, p.park.address].filter(Boolean).join(", ") })}, {t("hike.byCar", { t: A.minutes(p.drive) })}</li>{/if}
  </ul>
  <Conditions />
  <p class="note">{t("hike.note")}</p>
{:else}
  {#if !edit}
    <button class="sum" onclick={() => { edit = true; s.detent = s.wide ? s.detent : "full"; }}><span>{hours(w.hours)}, {t("hike.l" + w.level)}, {w.drive ? t("hike.upTo", { t: A.minutes(w.drive * 60) }) : t("hike.noDrive")}<small>{t("hike.leave")} {A.hourText(s.hikes.length ? s.hikeFor ?? start.getTime() : start.getTime())}</small></span><em>{t("hike.change")}</em></button>
    {#if s.hiking}<p class="find off"><i></i>{s.hiking}<button onclick={H.stop}>{t("hike.stop")}</button></p>{/if}
  {:else}<div class="form" data-nodrag>
    <label><span>{t("hike.hours")}<b>{hours(w.hours)}</b></span><input type="range" min="1" max="10" step="0.5" value={w.hours} oninput={e => H.setWish({ hours: +e.currentTarget.value })} /></label>
    <div class="levels" role="radiogroup" aria-label={t("hike.fit")}>{#each LEVELS as _, i}<button role="radio" aria-checked={w.level === i} class:on={w.level === i} onclick={() => H.setWish({ level: i })}>{t("hike.l" + i)}</button>{/each}</div>
    <p class="soft">{t("hike.levelNote", { v: num(v.flat), u: v.up, n: v.sac, s: t("hike.s" + v.sac) })}</p>
    <label><span>{t("hike.maxDrive")}<b>{w.drive ? A.minutes(w.drive * 60) : t("hike.noDrive")}</b></span><input type="range" min="0" max="150" step="15" value={w.drive} oninput={e => H.setWish({ drive: +e.currentTarget.value })} /></label>
    <div class="when"><span>{t("hike.leave")}</span>{#if s.hikeWhen || later}<button onclick={() => (s.hikeWhen = Date.now())}>{t("now")}</button>{/if}<input type="datetime-local" aria-label={t("hike.leave")} value={day(start)} min={day(new Date(clock))} max={day(new Date(clock + 10 * 86400000))} onchange={e => { const d = new Date(e.currentTarget.value); if (!isNaN(d.getTime())) s.hikeWhen = d.getTime(); }} /></div>
    {#if later}<p class="soft">{t("hike.tooDark")}</p>{:else if wished}<p class="warn">{wished}</p>{/if}
    <button class="find" onclick={() => { edit = false; s.detent = s.wide ? s.detent : "half"; H.find(); }}><Icon name="mountain" size={22} />{t("hike.find")}</button>
  </div>{/if}
  {#if s.hikeError}<p class="note" role="status">{s.hikeError}</p>{#if !edit}<button class="ghost" onclick={() => H.find()}>{t("tryAgain")}</button>{/if}{/if}
  {#if s.hikeNote}<p class="note" role="status">{s.hikeNote}</p>{/if}
  {#each s.hikes as h, i (h.id)}
    <button class="found" onclick={() => H.pick(h)}><span class="n">{i + 1}</span><span class="what"><b>{h.goals.map(g => g.name).join(", ")}</b>
      <span class="line">{A.minutes(Math.round(h.time / 300) * 300)}, {A.meters(h.route.length)}, {t("hike.up", { h: A.height(Math.round(h.up / 10) * 10) })}</span>
      <small>{[shape(h), h.sac ? t("hike.grade", { n: h.sac }) : "", h.park ? t("hike.byCar", { t: A.minutes(h.drive) }) : ""].filter(Boolean).join(", ")}{#if short(h)}<em>{short(h)}</em>{/if}</small></span></button>
  {/each}
  {#if s.hikes.length && !s.hiking}<button class="ghost" onclick={() => H.find(true)}>{t("hike.others")}</button>{/if}
  {#if edit}<p class="note small">{t("hike.privacy")}</p>{/if}
{/if}
<style>
  .soft{color:var(--soft);font-size:14px}.small{font-size:13px}
  .form{display:grid;gap:10px}label span{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-weight:500}label b{font-weight:600;font-size:18px;color:var(--accent);font-variant-numeric:tabular-nums;text-align:right}
  input[type=range]{width:100%;height:36px;margin:0;accent-color:var(--accent);display:block}
  .levels{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;background:var(--paper2);border-radius:14px;padding:4px}.levels button{border:0;background:none;border-radius:11px;min-height:44px;padding:4px 2px;font-size:14px;line-height:1.15;font-weight:500;color:var(--soft)}.levels .on{background:var(--paper);color:var(--accent);font-weight:600;box-shadow:0 1px 5px rgb(var(--shadow)/.16)}
  .when{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.when span{flex:1;font-weight:500}.when button,.when input{border:0;background:var(--paper2);border-radius:10px;padding:8px 12px;font-size:15px;font-weight:500;min-height:42px}
  .find,.main{display:flex;align-items:center;justify-content:center;gap:10px;border:0;border-radius:16px;min-height:54px;background:var(--accent);color:var(--onAccent);font-size:18px;font-weight:600;padding:0 16px}.find.off{background:var(--accentSoft);color:var(--ink);font-size:16px;font-weight:500;justify-content:flex-start;text-align:left}.find button{margin-left:auto;border:0;background:none;font-weight:600;color:var(--accent);min-height:44px;padding:0 4px}
  .sum{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:0;background:var(--paper2);border-radius:14px;padding:10px 14px;margin-bottom:8px;font-weight:500}.sum span{flex:1;min-width:0}.sum small{display:block;color:var(--soft);font-size:14px;font-weight:400}.sum em{font-style:normal;font-weight:600;color:var(--accent)}
  .find i{width:18px;height:18px;flex:none;border-radius:50%;border:2.5px solid var(--accent);border-right-color:transparent;animation:turn .9s linear infinite}@keyframes turn{to{transform:rotate(1turn)}}
  .found{display:flex;gap:12px;width:100%;text-align:left;border:0;background:none;padding:13px 2px;border-bottom:1px solid var(--line)}.n{width:26px;height:26px;flex:none;border-radius:50%;background:var(--accent);color:var(--onAccent);display:grid;place-items:center;font-weight:700;font-size:14px}.what{min-width:0;flex:1}.what b{display:block;font-size:18px;font-weight:600;line-height:1.25;overflow-wrap:anywhere}.line{display:block;font-variant-numeric:tabular-nums}.what small{display:block;color:var(--soft);font-size:14px}.what em{font-style:normal;font-weight:600;color:var(--bad);margin-left:8px}
  .facts{font-size:17px;font-variant-numeric:tabular-nums}.facts b{font-size:24px;font-weight:600;margin-right:6px}
  .go{display:flex;gap:8px;margin:12px 0 10px}.go button{height:54px;min-width:54px;border:0;border-radius:16px;background:var(--paper2);display:grid;place-items:center}.go .main{flex:1;display:flex;background:var(--accent)}
  .warn{background:var(--paper2);border-left:4px solid var(--bad);border-radius:4px 12px 12px 4px;padding:9px 12px;margin:0 0 8px;font-size:15px}
  ul{margin:10px 0;padding:0 0 0 18px}li{margin:4px 0}
  .ghost{border:0;background:var(--paper2);border-radius:12px;padding:12px 16px;font-weight:600;margin-top:12px;width:100%}
</style>
