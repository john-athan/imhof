<script lang="ts">
  import { t } from "../../shared/i18n";
  // The sheet over the map. On a phone it has three stops and follows the finger; on a wide window it is a fixed column.
  import { s } from "../lib/state.svelte";
  import * as C from "../map/controller";
  let { peek = 132, children, head }: { peek?: number; children: any; head: any } = $props();
  const px = (k: string) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(k)) || 0;
  let st = $state(px("--st")), sb = $state(px("--sb")); setTimeout(() => { st = px("--st"); sb = px("--sb"); }, 400);
  let h = $state(innerHeight), dragY = $state<number | null>(null), body: HTMLElement | undefined = $state(), top0 = 0, y0 = 0, t0 = 0, moved = false;
  const full = $derived(h - 64 - st), y = $derived(s.wide ? 0 : dragY ?? (s.detent === "full" ? 0 : s.detent === "half" ? full - Math.min(full, Math.max(330, h * .48)) : full - peek - sb));
  $effect(() => { const vis = s.wide ? 0 : full - y; if (dragY === null) C.setPadding({ bottom: s.wide ? 40 : Math.min(vis, h * .6) + 12, left: s.wide ? 420 : 24, top: s.wide ? 60 : 70 }); document.documentElement.style.setProperty("--sheet", `${s.wide ? 0 : Math.min(vis, h * .52)}px`); });
  $effect(() => { s.view; if (body) body.scrollTop = 0; });
  function down(e: PointerEvent) { if (s.wide || (e.target as HTMLElement).closest("input,[data-nodrag]")) return; top0 = y; y0 = e.clientY; t0 = e.timeStamp; moved = false; const t = e.currentTarget as HTMLElement; const mv = (m: PointerEvent) => { const d = m.clientY - y0; if (!moved && Math.abs(d) < 6) return; if (!moved) { moved = true; try { t.setPointerCapture(m.pointerId); } catch {} } dragY = Math.max(0, Math.min(full - peek - sb, top0 + d)); }; const up = (u: PointerEvent) => { t.removeEventListener("pointermove", mv); t.removeEventListener("pointerup", up); t.removeEventListener("pointercancel", up); if (!moved) return; const v = (u.clientY - y0) / Math.max(1, u.timeStamp - t0), end = (dragY ?? y) + v * 160, stops: [typeof s.detent, number][] = [["full", 0], ["half", full - Math.min(full, Math.max(330, h * .48))], ["peek", full - peek - sb]]; s.detent = stops.sort((a, b) => Math.abs(a[1] - end) - Math.abs(b[1] - end))[0][0]; dragY = null; }; t.addEventListener("pointermove", mv); t.addEventListener("pointerup", up); t.addEventListener("pointercancel", up); }
  // a list scrolled to its top hands a downward pull on to the sheet
  let ty = 0; function tstart(e: TouchEvent) { ty = e.touches[0].clientY; } function tmove(e: TouchEvent) { if (s.wide || !body) return; const d = e.touches[0].clientY - ty; if (s.detent !== "full" && Math.abs(d) > 24) { s.detent = d < 0 ? (s.detent === "peek" ? "half" : "full") : body.scrollTop <= 0 ? "peek" : s.detent; ty = e.touches[0].clientY; } else if (s.detent === "full" && body.scrollTop <= 0 && d > 70) { s.detent = "half"; ty = e.touches[0].clientY; } }
</script>
<svelte:window onresize={() => { h = innerHeight; st = px("--st"); sb = px("--sb"); }} />
<section class="sheet" class:wide={s.wide} class:drag={dragY !== null} style:height={s.wide ? "" : `${full}px`} style:transform={s.wide ? "" : `translateY(${y}px)`}>
  <div class="head" role="presentation" onpointerdown={down}><button class="grip" aria-label={s.detent === "full" ? t("shrink") : t("grow")} onclick={() => { if (!moved) s.detent = s.detent === "peek" ? "half" : s.detent === "half" ? "full" : "peek"; }}></button>{@render head()}</div>
  <div class="body" class:lock={!s.wide && s.detent !== "full"} bind:this={body} ontouchstart={tstart} ontouchmove={tmove} role="presentation" style:padding-bottom={s.wide ? "" : `${Math.max(24, y + 24)}px`}>{@render children()}</div>
</section>
<style>
  .sheet{position:fixed;left:0;right:0;bottom:0;background:var(--paper);border-radius:22px 22px 0 0;box-shadow:0 -2px 30px rgb(var(--shadow)/.16);display:flex;flex-direction:column;z-index:20;transition:transform .34s cubic-bezier(.2,.85,.25,1);will-change:transform}
  .sheet.drag{transition:none}
  .sheet.wide{top:14px;left:14px;right:auto;bottom:14px;width:384px;border-radius:20px;overflow:hidden;box-shadow:0 8px 40px rgb(var(--shadow)/.2)}
  .head{flex:none;touch-action:none;padding:0 16px}
  .grip{display:block;width:100%;height:20px;background:none;border:0;padding:0;margin:0;position:relative}
  .grip::after{content:"";position:absolute;left:50%;top:8px;width:38px;height:4px;margin-left:-19px;border-radius:2px;background:var(--line)}
  .wide .grip{height:14px;pointer-events:none}.wide .grip::after{display:none}
  .body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 16px 24px;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
  @media (prefers-reduced-motion:reduce){.sheet{transition:none}}
</style>
