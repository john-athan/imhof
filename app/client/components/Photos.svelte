<script lang="ts">
  // The photos around a place: a strip on the card, thumbnails on the map (controller.setPhotos), and one after the other in full.
  import { tick } from "svelte";
  import { t, locale } from "../../shared/i18n";
  import { commonsPage, credit, eighth, type Credit, type Photo } from "../../shared/point";
  import Icon from "./Icon.svelte"; import { around } from "../lib/around.svelte"; import { s } from "../lib/state.svelte"; import * as A from "../lib/actions"; import * as C from "../map/controller"; import * as N from "../lib/native";
  let { way = false }: { way?: boolean } = $props();
  const list = $derived(Array.isArray(around.photos) ? around.photos : []), open = $derived(around.open), p = $derived(open === null ? null : list[open]);
  let credits = $state<Record<string, Credit | null>>({}), reel = $state<HTMLElement>(), settle: any;
  $effect(() => { const f = p?.file; if (f && !(f in credits)) { credits[f] = null; credit(f).then(c => { credits[f] = c; }, () => { delete credits[f]; }); } });
  // opened from the map or the strip: the reel jumps there; after that the finger leads and the number follows
  $effect(() => { const i = open; if (i === null) return; tick().then(() => { if (reel && Math.round(reel.scrollLeft / reel.clientWidth) !== i) reel.scrollLeft = i * reel.clientWidth; }); });
  const scrolled = () => { clearTimeout(settle); settle = setTimeout(() => { if (reel && around.open !== null) around.open = Math.min(list.length - 1, Math.max(0, Math.round(reel.scrollLeft / reel.clientWidth))); }, 90); };
  const keys = (e: KeyboardEvent) => { if (open !== null && (e.key === "ArrowRight" || e.key === "ArrowLeft")) around.open = Math.min(list.length - 1, Math.max(0, open + (e.key === "ArrowRight" ? 1 : -1))); };
  const from = (x: Photo) => (x.along !== undefined ? t(x.m < 25 ? "photo.onWay" : "photo.offWay", { a: A.meters(x.along), m: A.meters(x.m) }) : x.m < 25 ? t("photo.here") : t("photo.where", { m: A.meters(x.m), d: t("dir." + eighth(x.deg)) }));
  const date = (d: string) => (d.length === 10 ? new Date(d + "T12:00").toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" }) : d.slice(0, 4));
  /** The sheet moves by transform, and inside it nothing can cover the screen. */
  const over = (n: HTMLElement) => { document.body.append(n); n.querySelector<HTMLElement>(".x")?.focus(); return { destroy: () => n.remove() }; };
</script>
<svelte:window onkeydown={keys} />
{#if around.photos === null}<div class="strip" aria-hidden="true">{#each [1, 2, 3, 4] as _}<i></i>{/each}</div>
{:else if around.photos === "failed"}<p class="note">{t("point.photosFail")}</p>
{:else if !list.length}<p class="note">{t(way ? "photo.noneWay" : "point.noPhotos")}</p>
{:else}<h2>{t(way ? "photo.way" : "point.photos")}</h2><div class="strip" data-nodrag>{#each list as x, i (x.file)}<button aria-label={`${x.title}, ${from(x)}`} onclick={() => (around.open = i)}><img src={x.thumb} alt="" loading="lazy" /><small>{A.meters(x.along ?? x.m)}</small></button>{/each}</div>{/if}
{#if p && open !== null}<div class="viewer" use:over role="dialog" aria-modal="true" aria-label={t("photo.view")}>
  <div class="reel" bind:this={reel} onscroll={scrolled}>{#each list as x, i (x.file)}<figure>{#if Math.abs(i - open) < 2}<img src={x.full} alt={x.title} style:background-image={`url("${x.thumb}")`} style:aspect-ratio={`${x.w}/${x.h}`} />{/if}</figure>{/each}</div>
  <button class="x" aria-label={t("photo.close")} onclick={() => (around.open = null)}><Icon name="close" /></button><span class="n">{t("photo.of", { i: open + 1, n: list.length })}</span>
  <div class="about"><b>{credits[p.file]?.text || p.title}</b><span>{[from(p), credits[p.file]?.taken && date(credits[p.file]!.taken)].filter(Boolean).join(", ")}</span><span>{[credits[p.file]?.by, credits[p.file]?.licence, "Wikimedia Commons"].filter(Boolean).join(", ")}</span>
    <div><button onclick={() => { const at = p.at; around.open = null; s.detent = "peek"; C.flyTo(at); }}><Icon name="pin" size={19} />{t("photo.show")}</button><button onclick={() => N.openUrl(commonsPage(p.file))}><Icon name="web" size={19} />Commons</button></div></div>
</div>{/if}
<style>
  h2{margin:14px 3px 8px}
  .strip{display:flex;gap:8px;overflow-x:auto;margin:0 -16px 6px;padding:0 16px;scrollbar-width:none;scroll-snap-type:x proximity;scroll-padding:16px}.strip::-webkit-scrollbar{display:none}.strip>*{flex:none;width:116px;height:92px;border-radius:14px;background:var(--paper2);border:0;padding:0;overflow:hidden;position:relative;scroll-snap-align:start}.strip img{display:block;width:100%;height:100%;object-fit:cover}.strip small{position:absolute;left:7px;bottom:5px;color:#fff;font-size:12.5px;font-weight:600;text-shadow:0 0 5px #000b,0 1px 2px #000}
  .viewer{position:fixed;inset:0;z-index:90;background:#0b0e12;color:#fff;display:flex;flex-direction:column}.reel{flex:1;min-height:0;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}.reel::-webkit-scrollbar{display:none}figure{flex:none;width:100%;height:100%;margin:0;display:grid;place-items:center;scroll-snap-align:center;scroll-snap-stop:always}figure img{max-width:100%;max-height:100%;min-height:0;object-fit:contain;background-size:contain;background-position:center;background-repeat:no-repeat}
  .x{position:absolute;right:14px;top:calc(var(--st,env(safe-area-inset-top)) + 14px);width:46px;height:46px;border:0;border-radius:50%;background:#0009;color:#fff;display:grid;place-items:center}.n{position:absolute;left:18px;top:calc(var(--st,env(safe-area-inset-top)) + 26px);font-size:14px;font-variant-numeric:tabular-nums;text-shadow:0 0 5px #000}
  .about{padding:14px 18px calc(16px + var(--sb,env(safe-area-inset-bottom)));display:grid;gap:3px;font-size:14px;color:#c4ccd3}.about b{color:#fff;font-size:16px;font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:3;line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.about div{display:flex;gap:9px;padding-top:10px}.about div button{display:flex;align-items:center;gap:8px;border:0;border-radius:13px;background:#ffffff1f;color:#fff;font-weight:600;font-size:15px;padding:11px 15px}
</style>
