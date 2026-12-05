<script lang="ts">
  import { t, locale } from "../../shared/i18n";
  import Icon from "./Icon.svelte"; import { s, keep } from "../lib/state.svelte"; import * as A from "../lib/actions"; import * as N from "../lib/native"; import * as C from "../map/controller"; import { arrow } from "../../shared/nav";
  const p = $derived(s.progress), n = $derived(p?.next), soon = $derived(p?.then && n && n.length < 160 ? p.then : null);
  function overview() { const r = s.routes[s.chosen]; s.follow = "off"; if (r) C.fit(r.line); }
</script>
<div class="top" role="status" aria-live="polite">
  {#if p?.arrived}<Icon name="flag" size={44} /><div><b>{t("arrived")}</b><span>{s.stops[s.stops.length - 1].place?.name ?? ""}</span></div>
  {:else if s.detour === "asking"}<span class="spin"></span><div><b>{t("newRoute")}</b><span>{t("leftRoute")}</span></div>
  {:else if s.detour === "failed"}<Icon name="uturn-left" size={44} /><div><b class="small">{t("noNewRoute")}</b><span>{t("driveBack")}</span></div>
  {:else if n}<Icon name={arrow(n.type)} size={48} /><div><b>{A.meters(p!.toNext)}</b><span>{n.streets?.[0] ?? n.text}</span>{#if n.exit}<span class="dim">{t("exitN", { n: n.exit })}</span>{/if}{#if soon}<span class="then">{t("then")} <Icon name={arrow(soon.type)} size={19} /></span>{/if}</div>
  {:else}<Icon name="locate" size={40} /><div><b>{t("findingPosition")}</b><span>{s.fix ? "" : t("fewSeconds")}</span></div>{/if}
</div>
<div class="side"><button aria-label={s.muted ? t("soundOn") : t("soundOff")} onclick={() => { s.muted = !s.muted; keep("muted", s.muted); if (s.muted) N.hush(); }}><Icon name={s.muted ? "mute" : "voice"} /></button><button aria-label={t("wholeRoute")} onclick={overview}><Icon name="overview" /></button></div>
{#if s.follow !== "guide"}<button class="re" onclick={() => { s.follow = "guide"; if (s.fix) A.onFix(s.fix); }}><Icon name="go" size={19} />{t("backToRoute")}</button>{/if}
<div class="bot"><div class="eta"><b>{p ? A.eta(p.timeLeft) : ""}</b><span>{p ? `${A.minutes(p.timeLeft)}, ${A.meters(p.left)}` : ""}</span></div>{#if s.sim}<em>{t("testDrive")}</em>{/if}<button onclick={A.endGuide}>{p?.arrived ? t("done") : t("end")}</button></div>
<style>
  .top{position:fixed;z-index:30;left:12px;right:12px;top:calc(12px + var(--st,env(safe-area-inset-top)));background:var(--accent);color:var(--onAccent);border-radius:22px;padding:16px 20px;display:flex;gap:18px;align-items:center;min-height:92px;box-shadow:0 8px 30px rgb(var(--shadow)/.3)}.top b{display:block;font-size:32px;line-height:1.05;font-weight:700;font-variant-numeric:tabular-nums}.top b.small{font-size:24px}.top div{min-width:0}.top span{display:block;font-size:19px;font-weight:500;line-height:1.2}.top .dim{opacity:.8;font-size:16px}.top .then{display:flex;gap:6px;align-items:center;font-size:15px;opacity:.85;margin-top:3px}
  .top .spin{width:38px;height:38px;border-radius:50%;border:4px solid #fff5;border-top-color:currentColor;animation:sp .9s linear infinite;flex:none}@keyframes sp{to{transform:rotate(1turn)}}
  .side{position:fixed;z-index:30;right:12px;top:calc(122px + var(--st,env(safe-area-inset-top)));display:grid;gap:10px}.side button{width:50px;height:50px;border-radius:50%;border:0;background:var(--paper);display:grid;place-items:center;box-shadow:0 3px 14px rgb(var(--shadow)/.22)}
  .re{position:fixed;z-index:30;left:50%;transform:translateX(-50%);bottom:calc(112px + var(--sb,env(safe-area-inset-bottom)));display:flex;gap:9px;align-items:center;border:0;border-radius:999px;background:var(--paper);color:var(--accent);font-weight:600;padding:13px 20px;box-shadow:0 3px 16px rgb(var(--shadow)/.25)}
  .bot{position:fixed;z-index:30;left:12px;right:12px;bottom:calc(12px + var(--sb,env(safe-area-inset-bottom)));background:var(--paper);border-radius:22px;padding:13px 14px 13px 20px;display:flex;align-items:center;gap:12px;box-shadow:0 6px 30px rgb(var(--shadow)/.24)}.eta{flex:1}.eta b{display:block;font-size:28px;line-height:1.1;font-weight:600;font-variant-numeric:tabular-nums}.eta span{color:var(--soft);font-variant-numeric:tabular-nums}.bot em{font-style:normal;color:var(--soft);font-size:14px}.bot button{border:0;border-radius:15px;height:50px;padding:0 20px;background:var(--paper2);color:var(--bad);font-weight:600;font-size:16px}
  @media (min-width:760px){.top{right:auto;width:400px}.bot{right:auto;width:400px}}
</style>
