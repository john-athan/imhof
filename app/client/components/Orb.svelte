<script lang="ts">
  // The Moon in the sky of the Earth, or the Earth in that of the Moon: a small globe with its night side, to be tapped.
  import { dark, type Phase } from "../../shared/moon";
  let { picture, label, phase, size, x, y, onclick }: { picture: string; label: string; phase: Phase; size: number; x: number; y: number; onclick: () => void } = $props();
  const closer = (e: WheelEvent) => { if (e.deltaY < 0) onclick(); };
</script>
<button aria-label={label} title={label} style:left={`${x}px`} style:top={`${y}px`} style:width={`${size}px`} style:height={`${size}px`} {onclick} onwheel={closer}>
  <img src={picture} alt="" draggable="false" /><svg viewBox="-1 -1 2 2" aria-hidden="true"><path d={dark(phase)} /></svg>
</button>
<style>
  button{position:fixed;z-index:8;transform:translate(-50%,-50%);padding:0;border:0;border-radius:50%;background:none;box-shadow:0 0 26px 2px rgb(214 224 255/.22);animation:rise .5s}
  button::after{content:"";position:absolute;inset:-8px;border-radius:50%}
  img,svg{position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:50%}
  img{filter:brightness(1.25)}path{fill:#04060c;opacity:.62}
  @keyframes rise{from{opacity:0}}
</style>
