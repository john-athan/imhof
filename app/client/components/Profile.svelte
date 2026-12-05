<script lang="ts">
  import { t, locale } from "../../shared/i18n";
  import { meters } from "../../shared/format";
  let { data, up, down }: { data: [number, number][]; up: number; down: number } = $props();
  const W = 340, H = 74, total = $derived(data[data.length - 1]?.[0] || 1), lo = $derived(Math.min(...data.map(d => d[1]))), hi = $derived(Math.max(...data.map(d => d[1]))), span = $derived(Math.max(40, hi - lo));
  const pts = $derived(data.map(([x, e]) => `${(x / total * W).toFixed(1)},${(H - 4 - (e - lo) / span * (H - 14)).toFixed(1)}`).join(" "));
</script>
<figure><svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" role="img" aria-label={t("profileLabel", { up, down })}><polygon points="0,{H} {pts} {W},{H}" fill="var(--accent)" opacity=".16" /><polyline points={pts} fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" /></svg>
<figcaption><span>{t("up", { n: up })}</span><span>{t("down", { n: down })}</span><span>{t("highest", { n: Math.round(hi) })}</span></figcaption></figure>
<style>figure{margin:12px 0 4px}svg{display:block;width:100%;height:74px;border-radius:12px;background:var(--paper2)}figcaption{display:flex;justify-content:space-between;color:var(--soft);font-size:14px;padding:7px 3px 0;font-variant-numeric:tabular-nums}</style>
