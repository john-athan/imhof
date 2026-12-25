<script lang="ts">
  import { t, lang } from "../../shared/i18n";
  import { clock } from "../../shared/format";
  import { along, type Ahead } from "../../shared/ahead";
  let { data, up, down, ahead = null, text = "", note = "" }: { data: [number, number][]; up: number; down: number; ahead?: Ahead[] | null; text?: string; note?: string } = $props();
  const W = 340, H = $derived(ahead ? 128 : 74), total = $derived(data[data.length - 1]?.[0] || 1), lo = $derived(Math.min(...data.map(d => d[1]))), hi = $derived(Math.max(...data.map(d => d[1]))), span = $derived(Math.max(40, hi - lo));
  const way = $derived(ahead ? data.map(d => ({ e: d[1], ...along(ahead, d[0]) })) : []);
  // with weather there is room above the summit, and more of it when the clouds hang just out of reach
  const top = $derived.by(() => { if (!ahead) return lo + span; const over = Math.min(...way.flatMap(w => w.decks.map(d => d.base)).filter(b => b > hi), Infinity); return Math.min(lo + span * 1.9, Math.max(lo + span * 1.3, over < Infinity ? over + span * .25 : 0)); });
  const X = (m: number) => m / total * W, Y = (e: number) => H - 4 - (e - lo) / (top - lo) * (H - 14), xy = (m: number, e: number) => `${X(m).toFixed(1)},${Math.max(-4, Math.min(H + 4, Y(e))).toFixed(1)}`;
  const pts = $derived(data.map(([m, e]) => xy(m, e)).join(" "));
  /** Each run of decks that touch from one point to the next is one shape. */
  const clouds = $derived.by(() => {
    const done: { up: string[]; lo: string[]; cover: number }[] = []; let open: { d: { base: number; top: number }; s: (typeof done)[0] }[] = [];
    way.forEach((w, i) => { const next: typeof open = []; for (const d of w.decks) { const o = open.find(x => x.d.base < d.top && d.base < x.d.top && !next.some(n => n.s === x.s)), c = o?.s ?? { up: [], lo: [], cover: 0 }; if (!o) done.push(c); c.up.push(xy(data[i][0], d.top)); c.lo.push(xy(data[i][0], d.base)); c.cover = Math.max(c.cover, d.cover); next.push({ d, s: c }); } open = next; });
    return done.filter(c => c.up.length > 1).map(c => ({ points: [...c.up, ...c.lo.reverse()].join(" "), cover: c.cover }));
  });
  const melt = $derived(way.map((w, i) => xy(data[i][0], w.melt)).join(" ")), meltAt = $derived.by(() => { const w = way[way.length >> 3]; return w && w.melt > lo && w.melt < top ? w.melt : null; });
  /** The word for the grey, inside the cloud at its left end; the snowfall limit is named on the side where the way is further from it. */
  const cloudAt = $derived.by(() => { const i = way.findIndex(w => w.decks.some(d => d.top > lo && d.base < top - (top - lo) * .2)), d = way[i]?.decks.find(d => d.top > lo && d.base < top - (top - lo) * .2); return d ? { x: Math.min(.7, data[i][0] / total), y: Math.max(4, Y(Math.min(d.top, top)) + 4) } : null; });
  const meltLeft = $derived.by(() => { if (meltAt === null) return true; const gap = (i: number) => Math.abs(Y(way[i].e) - Y(way[i].melt)), left = !(cloudAt && cloudAt.x < .3 && Math.abs(cloudAt.y + 10 - (Y(way[0].melt) - 9)) < 22); return left && gap(way.length >> 3) >= gap(way.length - 1 - (way.length >> 3)); });
  const height = (m: number) => `${(Math.round(m / 50) * 50).toLocaleString(lang() === "de" ? "de-DE" : "en-US")} m`;
  /** Start, highest point and end, unless they would stand on each other. */
  const marks = $derived.by(() => { if (!way.length) return []; const peak = data.reduce((b, d, i) => (d[1] > data[b][1] ? i : b), 0), n = data.length - 1, at = data[peak][0] / total; return [0, ...(at > .3 && at < .7 ? [peak] : []), n].map(i => ({ x: data[i][0] / total, at: way[i].at, temp: Math.round(way[i].temp) || 0 })); });
</script>
<figure><div class="chart"><svg viewBox="0 0 {W} {H}" style:height="{H}px" preserveAspectRatio="none" role="img" aria-label={[t("profileLabel", { up, down }), ahead ? t("profileAhead") : "", text].filter(Boolean).join(". ")}><polygon points="0,{H} {pts} {W},{H}" fill="var(--accent)" opacity=".16" />{#each clouds as c}<polygon points={c.points} fill="var(--soft)" opacity={.12 + .18 * c.cover} />{/each}{#if meltAt !== null}<polyline points={melt} fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" opacity=".7" />{/if}<polyline points={pts} fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" /></svg>
{#if cloudAt}<span class="tag" style:left="calc({cloudAt.x * 100}% + 8px)" style:top="{cloudAt.y}px">☁ {t("clouds")}</span>{/if}
{#if meltAt !== null}<span class="tag melt" class:right={!meltLeft} style:top="{Y(way[meltLeft ? way.length >> 3 : way.length - 1 - (way.length >> 3)].melt) - 1}px">❄ {t("meltAt", { h: height(meltAt) })}</span>{/if}</div>
{#if marks.length}<div class="hours">{#each marks as k, i}<span style:left="{k.x * 100}%" class:first={!i} class:last={i === marks.length - 1}>{clock(k.at)} <b>{k.temp}°</b></span>{/each}</div>{/if}
<figcaption><span>{t("up", { n: up })}</span><span>{t("down", { n: down })}</span><span>{t("highest", { n: Math.round(hi) })}</span></figcaption>
{#if text}<p>{text}{#if note}<small>{note}</small>{/if}</p>{/if}</figure>
<style>figure{margin:12px 0 4px}.chart{position:relative}svg{display:block;width:100%;border-radius:12px;background:var(--paper2)}figcaption{display:flex;justify-content:space-between;color:var(--soft);font-size:14px;padding:7px 3px 0;font-variant-numeric:tabular-nums}
  .melt{left:8px;transform:translateY(-100%)}.melt.right{left:auto;right:8px}.tag{position:absolute;white-space:nowrap;font-size:12.5px;font-weight:500;color:var(--ink);background:color-mix(in srgb,var(--paper2) 78%,transparent);border-radius:6px;padding:0 5px}.hours{position:relative;height:25px;font-size:14px;font-variant-numeric:tabular-nums;color:var(--soft)}.hours span{position:absolute;top:6px;transform:translateX(-50%);white-space:nowrap}.hours .first{transform:none;padding-left:3px}.hours .last{transform:translateX(-100%);padding-right:3px}.hours b{color:var(--ink);font-weight:600}
  p{margin:10px 3px 0;font-size:15px;line-height:1.4}small{display:block;color:var(--soft);font-size:13px;padding-top:2px}</style>
