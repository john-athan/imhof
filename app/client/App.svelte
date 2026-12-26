<script lang="ts">
  import { t } from "../shared/i18n";
  import { onMount } from "svelte";
  import PlaceFiles from "./components/PlaceFiles.svelte";
  import Appointment from "./components/Appointment.svelte";
  import HikePanel from "./components/HikePanel.svelte";
  import { around } from "./lib/around.svelte"; import Conditions from "./components/Conditions.svelte";
  import Icon from "./components/Icon.svelte"; import Sheet from "./components/Sheet.svelte"; import Search from "./components/Search.svelte"; import Home from "./components/Home.svelte"; import Row from "./components/Row.svelte"; import PlaceCard from "./components/PlaceCard.svelte"; import RoutePanel from "./components/RoutePanel.svelte"; import Steps from "./components/Steps.svelte"; import Guide from "./components/Guide.svelte"; import Layers from "./components/Layers.svelte"; import Areas from "./components/Areas.svelte"; import Moon from "./components/Moon.svelte"; import Orb from "./components/Orb.svelte";
  import { s, go, home, toggleSaved } from "./lib/state.svelte"; import * as A from "./lib/actions"; import * as C from "./map/controller"; import * as N from "./lib/native"; import * as H from "./lib/hike"; import { getRegion } from "./lib/routing";
  import { besideEarth, phase } from "../shared/moon";
  import { PALETTES } from "../shared/light"; import { CREDITS } from "../shared/sources";
  let el: HTMLElement, ready = $state(false);
  const mq = matchMedia("(min-width: 760px)"); s.wide = mq.matches; mq.onchange = () => (s.wide = mq.matches);

  onMount(() => {
    A.updateLight();
    N.on({ fix: A.onFix, denied: () => { s.denied = true; s.follow = "off"; }, heading: A.onHeading, link: A.openLink, back: A.back });
    C.create(el, A.look(), { tapPoi: A.tapPoi, tapMap: A.tapMap, hold: A.hold, moved: () => { if (s.category) s.dirty = true; A.updateLight(); }, dragged: A.stopFollow, tapResult: p => A.open(p, false), tapRoute: i => { if (s.view !== "hike") A.choose(i); else if (!s.picked && s.hikes[i]) H.pick(s.hikes[i]); }, view: (b, p, z, lat) => { s.bearing = b; s.pitch = p; s.zoom = z; s.lat = lat; }, snow: x => { s.snowSeen = x; }, weather: w => { s.sky = w; } }, A.now)
      .then(() => { ready = true; getRegion().then(r => (s.region = r)); const l = N.initialLink(); if (l) A.openLink(l); else if (!localStorage.getItem("imhof.seen")) { localStorage.setItem("imhof.seen", "1"); A.locate(); } else if (N.isApp) N.startLocation(); });
    const t = setInterval(A.updateLight, 60000);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") A.back(); if (e.key === "/" && !(e.target as HTMLElement).closest("input")) { e.preventDefault(); document.querySelector<HTMLInputElement>(".search input")?.focus(); } };
    const net = () => (s.online = navigator.onLine); addEventListener("keydown", key); addEventListener("online", net); addEventListener("offline", net);
    return () => clearInterval(t);
  });
  $effect(() => { s.lightChoice; s.minute; s.when; s.view; s.mode; A.updateLight(); if (!ready) return; const t = setTimeout(C.timeChanged, 350); return () => clearTimeout(t); });
  $effect(() => { const l = A.look(); if (ready) C.setLook(l); });
  $effect(() => { const u = PALETTES[s.light].ui, p = PALETTES[s.light], r = document.documentElement.style; for (const [k, v] of Object.entries(u)) r.setProperty("--" + k, v); r.setProperty("--space1", p.space[0]); r.setProperty("--space2", p.space[1]); r.setProperty("--fog", p.fog); r.colorScheme = s.light === "nacht" ? "dark" : "light"; document.querySelector('meta[name="theme-color"]')?.setAttribute("content", p.horizon); N.statusLight(s.light === "nacht" || s.base === "luftbild" || s.view === "moon"); });
  const flying = $derived(s.view === "guide");
  // the Moon hangs beside the Earth once the globe leaves room for it, in the phase it has
  const ORB = 54; let size = $state({ w: innerWidth, h: innerHeight });
  const moon = $derived(s.view === "home" && !s.typing && s.editing === null && s.detent !== "full" ? besideEarth(size.w, size.h, s.zoom, s.lat, ORB, s.wide ? 398 : 0) : null);
  const moonPhase = $derived.by(() => { s.minute; return moon && phase(A.now()); });
  const title = $derived(({ route: t("title.route"), steps: t("title.steps"), layers: t("title.layers"), saved: t("title.saved"), areas: t("title.areas"), hike: s.picked ? s.picked.goals.map(g => g.name).join(", ") : t("hike.title"), about: t("dataFrom") } as Record<string, string>)[s.view as string] ?? "");
  const searching = $derived(s.editing !== null || s.view === "home" || s.view === "results");
</script>

<svelte:window onresize={() => (size = { w: innerWidth, h: innerHeight })} />
<main bind:this={el} class="map"></main>
{#if s.appointment}{#key s.appointment}<Appointment request={s.appointment} />{/key}{/if}
{#if flying}<Guide />{:else if s.view === "moon"}<Moon />{:else}
  {#if moon && moonPhase}<Orb picture="/moon/moon.webp" label={t("moonGo")} phase={moonPhase} size={ORB} x={moon.x} y={moon.y} onclick={() => go("moon")} />{/if}
  <div class="stack" class:wide={s.wide} class:tight={s.view === "route"}>
    {#if !s.online}<span class="off">{t("offline")}</span>{/if}
    {#if s.zoom >= 8}<button class="snow sky" class:on={s.weather} aria-pressed={s.weather} aria-label={`${t("weather")}: ${s.weather ? A.weatherText() : t("snowOff")}`} title={s.weather ? A.weatherText() : t("weatherHint")} onclick={A.toggleWeather}>{s.weather ? A.weatherShort() : "☁"}</button>{/if}
    {#if s.view === "route"}<Conditions brief />{/if}
    {#if s.zoom >= 8}<button class="snow line" class:on={s.snow} aria-pressed={s.snow} aria-label={`${t("snow")}: ${s.snow ? A.snowText() : t("snowOff")}`} title={s.snow ? A.snowText() : t("snowHint")} onclick={A.toggleSnow}>❄{s.snow ? " " + A.snowShort() : ""}</button>{/if}
    <button aria-label={t("layers")} class:on={s.view === "layers"} onclick={() => (s.view === "layers" ? home() : go("layers", "half"))}><Icon name="layers" /></button>
    <button aria-label={t("tilt")} onclick={C.tilt}><Icon name="mountain" /></button>
    {#if Math.abs(s.bearing) > 1 || s.pitch > 3}<button aria-label={t("north")} onclick={C.north}><svg width="26" height="26" viewBox="0 0 26 26" style:transform={`rotate(${-s.bearing}deg) rotateX(${Math.min(55, s.pitch)}deg)`} aria-hidden="true"><path d="M13 2 17 13H9Z" fill="#d23b2f" /><path d="M13 24 9 13h8Z" fill="currentColor" opacity=".45" /></svg></button>{/if}
  </div>
  <button class="me" class:on={s.follow === "place"} class:wide={s.wide} class:hide={!s.wide && s.detent === "full"} aria-label={t("me")} onclick={A.locate}><Icon name={s.heading !== null ? "go" : "locate"} size={24} /></button>
  {#if s.view === "results" && s.category && s.dirty}<button class="again" onclick={() => A.browse(s.category!, true)}>{t("searchHere")}</button>{/if}

  <Sheet peek={s.view === "home" ? 136 : s.view === "place" ? 150 : 96}>
    {#snippet head()}
      {#if searching}<Search />
      {:else}<div class="title">{#if s.view === "place" && s.place}<div><h1>{s.place.name}</h1><p>{[(s.place.name === t("point.marked") && around.where?.area) || s.place.kind, A.away(s.place) && t("away", { d: A.away(s.place) })].filter(Boolean).join(", ")}</p></div>{:else}<div><h1>{title}</h1></div>{/if}<button class="x" aria-label={t("close")} onclick={() => A.back()}><Icon name="close" size={21} /></button></div>{/if}
    {/snippet}
    {#if s.editing !== null || s.view === "home" || (s.view === "results" && s.typing)}<Home />
    {:else if s.view === "results"}{#each s.found as p (p.id)}<Row {p} onpick={() => A.open(p)} />{/each}{#if s.searchError}<p class="note">{s.searchError}</p>{/if}
    {:else if s.view === "place" && s.place}<PlaceCard />
    {:else if s.view === "route"}<RoutePanel />
    {:else if s.view === "steps"}<Steps />
    {:else if s.view === "hike"}<HikePanel />
    {:else if s.view === "layers"}<Layers />
    {:else if s.view === "areas"}<Areas />
    {:else if s.view === "saved"}<PlaceFiles />{#each s.saved as p (p.id)}<Row {p} icon="star" onpick={() => A.open(p)} />{/each}
    {:else if s.view === "about"}<p class="note">{t("aboutNote")}</p><dl>{#each CREDITS as c}<dt>{t("credit." + c.id)}</dt><dd><button onclick={() => N.openUrl(c.url)}>{t("who." + c.id)}</button></dd>{/each}</dl>{/if}
  </Sheet>
{/if}
{#if s.view !== "moon"}<button class="credit" class:flying class:wide={s.wide} disabled={flying} onclick={() => go("about", "half")}>© OpenStreetMap</button>{/if}
{#if s.toast}<div class="toast" role="status">{s.toast}</div>{/if}

<style>
  .map{position:fixed;inset:0}
  .stack{position:fixed;z-index:10;right:12px;top:calc(12px + var(--st,env(safe-area-inset-top)));display:grid;gap:10px;justify-items:end}
  .stack button,.me{width:50px;height:50px;border-radius:50%;border:0;background:var(--paper);display:grid;place-items:center;color:var(--ink);box-shadow:0 2px 14px rgb(var(--shadow)/.2)}
  .stack.tight{gap:6px}
  .stack .on,.me.on{color:var(--accent)}
  .stack .snow{width:auto;min-width:50px;height:50px;border-radius:999px;padding:0 15px;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}
  .off{background:var(--ink);color:var(--paper);border-radius:999px;padding:6px 13px;font-size:14px;font-weight:600}
  .me{position:fixed;z-index:10;right:12px;bottom:calc(var(--sheet) + 14px);transition:bottom .34s cubic-bezier(.2,.85,.25,1),opacity .2s}.me.wide{bottom:34px}.hide{opacity:0;pointer-events:none}
  .again{position:fixed;z-index:10;left:50%;transform:translateX(-50%);top:calc(16px + var(--st,env(safe-area-inset-top)));border:0;border-radius:999px;background:var(--paper);color:var(--accent);font-weight:600;padding:12px 20px;box-shadow:0 2px 14px rgb(var(--shadow)/.2)}
  .title{display:flex;gap:10px;align-items:flex-start;padding-bottom:12px}.title div{flex:1;min-width:0}.title p{color:var(--soft);font-size:15px;margin-top:2px}
  .x{width:38px;height:38px;border-radius:50%;border:0;background:var(--paper2);display:grid;place-items:center;color:var(--soft);flex:none}
  .credit{position:fixed;z-index:9;left:10px;bottom:calc(var(--sheet) + 6px);border:0;background:none;font-size:11px;color:var(--ink);opacity:.65;padding:4px;text-shadow:0 0 4px var(--paper),0 0 4px var(--paper);transition:bottom .34s cubic-bezier(.2,.85,.25,1)}.credit.wide{left:auto;right:10px;bottom:6px}
  .credit.flying{bottom:calc(98px + var(--sb,0px));left:14px;right:auto}
  .toast{position:fixed;z-index:60;left:50%;transform:translateX(-50%);bottom:calc(var(--sheet) + 76px);background:var(--ink);color:var(--paper);border-radius:14px;padding:12px 18px;font-weight:500;max-width:86vw;box-shadow:0 6px 24px rgb(var(--shadow)/.3)}
  dl{margin:0}dt{font-weight:600;margin-top:12px}dd{margin:1px 0 0}dd button{border:0;background:none;padding:2px 0;text-align:left;color:var(--soft)}
</style>
