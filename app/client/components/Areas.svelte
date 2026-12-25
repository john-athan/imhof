<script module lang="ts">
  let ctl: AbortController | null = null;
</script>
<script lang="ts">
  import { onMount, tick } from "svelte";
  import { t, locale } from "../../shared/i18n";
  import Icon from "./Icon.svelte";
  import { s, keep, toast } from "../lib/state.svelte";
  import * as C from "../map/controller";
  import { areaList, checkArea, dropArea, saveArea } from "../map/tiles";
  import { dropRegion, getRegion, takeRegion } from "../lib/routing";
  import { nearest } from "../../shared/places";
  import { AREA_LIMIT, tileCount, type Area } from "../map/tiles-math";

  s.areas = areaList();
  let count = $state(0), confirm = $state("");
  let result = $state<{id:string; failed:number; blank:number} | null>(null);
  let deleting = $state(false);
  let report: HTMLElement | undefined = $state();
  const mb = (b: number) => b && b < 500000 ? `${Math.ceil(b / 1000)} kB` : `${Math.round(b / 1e6)} MB`;
  onMount(()=>C.watchBox(()=>count = tileCount(C.box())));
  getRegion().then(r => (s.region = r)); let file: HTMLInputElement | undefined = $state();
  async function take(f: File | undefined) {
    if (!f) return; s.taking = { done: 0, all: f.size };
    try { s.region = await takeRegion(f, n => (s.taking = { done: n, all: f.size })); toast(t("routesNowOffline")); } catch (e: any) { toast(e.message); }
    s.taking = null; if (file) file.value = "";
  }
  async function run(action:"save"|"check"|"retry", area?:Area) {
    if (s.area || deleting) return;
    if (action === "check") { s.toast = ""; s.detent = "full"; result = null; }
    ctl = new AbortController();
    const {signal} = ctl, box = area?.box ?? C.box();
    const progress = (done: number, all: number) => { s.area = {done, all}; };
    progress(0, 1); confirm = "";
    try {
      if (action === "check" && area) {
        const {failed, blank} = await checkArea(area, progress, signal);
        result = {id:area.id,failed,blank:blank.length};
      } else {
        let name = area?.name;
        if (!name) {
          const n = await nearest(C.center(), url=>fetch(url,{signal}));
          if (signal.aborted) return;
          name = n.name === t("point.marked") ? n.address : n.address.replace(/^\d{4,5}\s+/, "").split(",")[0] || n.name;
        }
        const a = await saveArea(name, box, progress, signal, area);
        result = null;
        toast(t("areaSaved", { name: a.name }));
      }
    } catch (e: any) { if (e.name !== "AbortError") toast(e.message); }
    finally { s.area = null; ctl = null; s.areas = areaList(); }
    if (action === "check") { await tick(); report?.scrollIntoView({block:"nearest"}); }
  }
  async function remove(id:string) {
    if (s.area || deleting) return;
    if (confirm !== id) { confirm = id; return; }
    deleting = true;
    try { await dropArea(id); s.areas = areaList(); }
    catch { toast(t("areaStorage")); }
    finally { deleting = false; confirm = ""; result = null; }
  }
</script>
<p class="note">{t("areasHint")}</p>
{#if s.area}<div class="prog"><span style:width={`${s.area.done / s.area.all * 100}%`}></span></div><div class="pr"><span>{t("tilesOf", { done: s.area.done, all: s.area.all })}</span><button onclick={() => ctl?.abort()}>{t("cancel")}</button></div>
{:else}<button class="main" disabled={count > AREA_LIMIT || deleting} onclick={()=>run("save")}><Icon name="down" size={20} />{count > AREA_LIMIT ? t("zoomCloser") : t("saveArea")}</button>{#if count <= AREA_LIMIT}<p class="sz">{t("areaSize", { count, mb: Math.max(1, Math.round(count * .14)) })}</p>{/if}{/if}
{#each s.areas as a (a.id)}
  <div class="area">
    <button class="nm" onclick={() => C.fit([[a.box[0], a.box[1]], [a.box[2], a.box[3]]])}>
      <b>{a.name}</b><small>{mb(a.bytes)}, {new Date(a.at).toLocaleDateString(locale())}</small>
    </button>
    <button class="del" disabled={!!s.area || deleting} class:sure={confirm === a.id} aria-label={confirm === a.id ? t("deleteSure") : t("delete")} onclick={()=>remove(a.id)}>
      {#if confirm === a.id}{t("delete")}{:else}<Icon name="trash" size={20} />{/if}
    </button>
  </div>
  {@const checked = result?.id === a.id ? result : null}
  {@const blank = checked?.blank ?? a.blank?.length ?? 0}
  <div class="checks">
    <button disabled={!!s.area || deleting} onclick={()=>run("check",a)}>{t("areaCheck")}</button>
    {#if checked?.failed || blank}
      <button disabled={!!s.area || deleting} onclick={()=>run("retry",a)}>{t("areaRetry")}</button>
    {/if}
  </div>
  {#if checked && !s.area}
    <p class="note" role="status" bind:this={report}>{checked.failed ? t(checked.failed === 1 ? "areaMissingOne" : "areaMissing",{count:checked.failed}) : t("areaChecked",{count:a.tiles-checked.blank})}</p>
  {/if}
  {#if blank}<p class="note">{t(blank === 1 ? "areaBlankOne" : "areaBlank",{count:blank})}</p>{/if}
{/each}
<h2>{t("routesOffline")}</h2>
{#if s.taking}<div class="prog"><span style:width={`${s.taking.done / s.taking.all * 100}%`}></span></div><p class="sz">{t("mbOf", { done: mb(s.taking.done), all: mb(s.taking.all) })}</p>
{:else if s.region}<div class="area"><div class="nm"><b>{s.region.name}</b><small>{mb(s.region.bytes)}, {t("builtOn", { d: new Date(s.region.built).toLocaleDateString(locale()) })}</small></div><button class="del" class:sure={confirm === "region"} aria-label={confirm === "region" ? t("deleteSure") : t("deleteRegion")} onclick={async () => { if (confirm !== "region") { confirm = "region"; return; } await dropRegion(); s.region = null; confirm = ""; }}>{#if confirm === "region"}{t("delete")}{:else}<Icon name="trash" size={20} />{/if}</button></div>
  <button class="ghost" onclick={() => file?.click()}>{t("newerFile")}</button>
{:else}<p class="note">{t("regionNone")}</p><button class="ghost" onclick={() => file?.click()}>{t("chooseFile")}</button>{/if}
<input bind:this={file} type="file" hidden onchange={e => take(e.currentTarget.files?.[0])} />
<label class="sw"><span><b>{t("useServer")}</b><small>{t("useServerHint")}</small></span><input type="checkbox" checked={s.server} onchange={e => { s.server = e.currentTarget.checked; keep("server", s.server); }} /></label>
<style>
  .checks{display:flex;flex-wrap:wrap;gap:12px}.checks button{padding:10px 3px;min-height:44px;background:none;border:0;color:var(--accent);font-weight:600}.checks button:disabled{opacity:.55}.area .nm{overflow-wrap:anywhere;min-width:0}
  .ghost{border:0;background:var(--paper2);border-radius:12px;padding:11px 16px;font-weight:600}div.nm{padding:12px 3px}
  .sw{display:flex;align-items:center;gap:14px;padding:15px 3px}.sw span{flex:1}.sw b{display:block;font-weight:500}.sw small{color:var(--soft);font-size:14px}.sw input{appearance:none;width:50px;height:30px;border-radius:15px;background:var(--line);position:relative;margin:0;flex:none}.sw input::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0004;transition:transform .2s}.sw input:checked{background:var(--accent)}.sw input:checked::after{transform:translateX(20px)}
  .main{width:100%;height:52px;border:0;border-radius:16px;background:var(--accent);color:var(--onAccent);font-weight:600;font-size:17px;display:flex;gap:9px;align-items:center;justify-content:center}.main:disabled{background:var(--paper2);color:var(--soft)}.sz{color:var(--soft);font-size:14px;text-align:center;margin:8px 0 14px}
  .prog{height:10px;border-radius:5px;background:var(--paper2);overflow:hidden}.prog span{display:block;height:100%;background:var(--accent);transition:width .2s}.pr{display:flex;justify-content:space-between;align-items:center;color:var(--soft);font-size:14px;font-variant-numeric:tabular-nums}.pr button{border:0;background:none;color:var(--bad);font-weight:600;padding:10px 0}
  .area{display:flex;align-items:center;border-top:1px solid var(--line)}.nm{flex:1;text-align:left;border:0;background:none;padding:12px 3px}.nm b{display:block;font-weight:600}.nm small{color:var(--soft);font-size:14px}.del{border:0;background:none;color:var(--soft);min-width:48px;height:48px;display:grid;place-items:center}.del.sure{color:var(--bad);font-weight:600}
</style>
