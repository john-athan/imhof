// The Android shell, when there is one (android/, class Bridge); otherwise the browser's own means.
import type { Fix } from "../../shared/nav";
type Shell = { startLocation(): void; stopLocation(): void; startGuide(text: string): void; updateGuide(text: string): void; stopGuide(): void; speak(clips: string): void; hush(): void; share(text: string): void; open(url: string): void; intent(): string; light(dark: boolean): void; heading(on: boolean): void };
const shell = (globalThis as any).ImhofShell as (Shell & { exportPlaces(raw: string): void }) | undefined;
export const isApp = !!shell;

type Handlers = { fix: (f: Fix) => void; denied: () => void; heading: (deg: number) => void; link: (uri: string) => void; back: () => boolean };
const H: Partial<Handlers> = {};
(globalThis as any).imhof = { fix: (f: Fix) => H.fix?.(f), denied: () => H.denied?.(), heading: (d: number) => H.heading?.(d), link: (u: string) => H.link?.(u), back: () => H.back?.() ?? false };
export const on = (h: Partial<Handlers>) => { Object.assign(H, h); };
export const initialLink = (): string => shell?.intent() ?? "";

let watch: number | null = null;
export function startLocation() {
  if (shell) return shell.startLocation();
  if (watch !== null || !navigator.geolocation) return;
  watch = navigator.geolocation.watchPosition(p => H.fix?.({ at: [p.coords.longitude, p.coords.latitude], acc: p.coords.accuracy, speed: p.coords.speed, heading: p.coords.heading, time: p.timestamp }), e => { if (e.code === 1) H.denied?.(); }, { enableHighAccuracy: true, maximumAge: 2000 });
}
export function stopLocation() { if (shell) shell.stopLocation(); else if (watch !== null) { navigator.geolocation.clearWatch(watch); watch = null; } }
let lock: any = null;
export function startGuide(text: string) { if (shell) shell.startGuide(text); else (navigator as any).wakeLock?.request("screen").then((l: any) => (lock = l)).catch(() => {}); }
export const updateGuide = (text: string) => shell?.updateGuide(text);
export function stopGuide() { if (shell) shell.stopGuide(); else { lock?.release(); lock = null; } }
/** Plays recorded lines (shared/voice.ts), one after the other; a new line cuts off what is still being said. */
let playing: HTMLAudioElement | null = null;
export function hush() { if (shell) shell.hush(); else { playing?.pause(); playing = null; } }
export function speak(clips: string[]) {
  if (!clips.length) return; if (shell) return shell.speak(clips.join(","));
  hush(); const next = (i: number) => { if (i >= clips.length) return; const a = (playing = new Audio(`/voice/${clips[i]}.ogg`)); a.onended = () => { if (playing === a) next(i + 1); }; a.play().catch(() => {}); }; next(0);
}
export const share = (text: string) => { if (shell) shell.share(text); else if (navigator.share) navigator.share({ text }).catch(() => {}); else navigator.clipboard?.writeText(text); };
export const openUrl = (url: string) => { if (shell) shell.open(url); else window.open(url, "_blank", "noopener"); };
export const statusLight = (dark: boolean) => shell?.light(dark);
export const watchHeading = (onOff: boolean) => shell?.heading(onOff);

export function exportPlaces(raw: string) {
  if (shell) return shell.exportPlaces(raw);
  const link = document.createElement("a");
  link.download = "Imhof.geojson";
  link.href = URL.createObjectURL(new Blob([raw], { type: "application/geo+json" }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
