<script lang="ts">
  import { onMount } from "svelte";
  import { t } from "../../shared/i18n";
  import { MOON } from "../../shared/light"; import { phase } from "../../shared/moon";
  import { toast } from "../lib/state.svelte"; import * as A from "../lib/actions"; import { openMoon } from "../map/moon"; import Orb from "./Orb.svelte";
  let el: HTMLElement, w = $state(innerWidth), top = $state(0);
  // from the Moon the Earth shows the phase that is missing on the Moon
  const p = phase(A.now()), earth = { lit: 1 - p.lit, waxing: !p.waxing };
  onMount(() => { top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--st")) || 0; return openMoon(el, () => toast(t("moonOffline"))); });
</script>
<svelte:window onresize={() => (w = innerWidth)} />
<section aria-label={t("moon")} style:--space1={MOON.space[0]} style:--space2={MOON.space[1]} style:--space="1"><div class="globe" bind:this={el}></div></section>
<Orb picture="/moon/earth.webp" label={t("earthGo")} phase={earth} size={58} x={w - 45} y={top + 45} onclick={() => A.back()} />
<p>NASA/GSFC/Arizona State University</p>
<style>
  section{position:fixed;inset:0;z-index:7;transform-origin:24% 20%;animation:near .7s cubic-bezier(.2,.8,.25,1);background:#04060c}
  .globe{position:absolute;inset:0}
  p{position:fixed;z-index:8;left:14px;bottom:calc(8px + var(--sb,0px));font-size:11px;color:#fff;opacity:.6;pointer-events:none;text-shadow:0 0 4px #000}
  @keyframes near{from{transform:scale(.12);opacity:0}}
</style>
