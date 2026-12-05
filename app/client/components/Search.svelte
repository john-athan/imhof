<script lang="ts">
  import { t, locale } from "../../shared/i18n";
  import Icon from "./Icon.svelte"; import { s, go } from "../lib/state.svelte"; import * as A from "../lib/actions";
  let input: HTMLInputElement | undefined = $state();
  $effect(() => { if (s.editing !== null) input?.focus(); });
  const focus = () => { s.typing = true; s.detent = "full"; };
  function leave() { if (s.editing !== null) { s.editing = null; s.query = ""; s.found = []; s.typing = false; s.detent = "half"; } else if (s.typing && !s.query) { s.typing = false; s.detent = "peek"; input?.blur(); } else A.clear(); }
</script>
<form class="search" class:on={s.typing} data-nodrag onsubmit={e => { e.preventDefault(); input?.blur(); A.submit(); }}>
  {#if s.typing || s.query}<button type="button" class="ib" aria-label={t("back")} onclick={leave}><Icon name="back" /></button>{:else}<span class="ib"><Icon name="search" /></span>{/if}
  <input bind:this={input} value={s.query} placeholder={s.editing !== null ? t("placeOrAddress") : t("where")} aria-label={t("search")} enterkeyhint="search" autocomplete="off" spellcheck="false" onfocus={focus} oninput={e => A.type(e.currentTarget.value)} />
  {#if s.searching}<span class="spin" aria-label={t("searching")}></span>{:else if s.query}<button type="button" class="ib" aria-label={t("clear")} onclick={() => { A.type(""); s.category = null; input?.focus(); }}><Icon name="close" size={20} /></button>
  {:else if s.editing === null}<button type="button" class="ib" aria-label={t("savedPlaces")} onclick={() => { s.typing = false; go("saved", "half"); }}><Icon name="star" /></button>{/if}
</form>
<style>
  .search{display:flex;align-items:center;height:52px;border-radius:16px;background:var(--paper2);padding:0 4px;margin-bottom:12px}
  .search.on{box-shadow:inset 0 0 0 2px var(--accent)}
  input{flex:1;min-width:0;border:0;background:none;outline:none;font-size:18px;font-weight:500;padding:0 4px;height:100%}input::placeholder{color:var(--soft)}
  .ib{width:44px;height:44px;display:grid;place-items:center;border:0;background:none;color:var(--soft);border-radius:50%;flex:none}
  .spin{width:18px;height:18px;margin-right:13px;border-radius:50%;border:2.5px solid var(--line);border-top-color:var(--accent);animation:sp .8s linear infinite}@keyframes sp{to{transform:rotate(1turn)}}
</style>
