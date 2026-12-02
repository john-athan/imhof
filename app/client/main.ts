import { mount } from "svelte";
import App from "./App.svelte";
const bars = (globalThis as any).ImhofShell?.bars?.().split(",");
if (bars && bars[0] !== "0") { const r = document.documentElement.style; r.setProperty("--st", bars[0] + "px"); r.setProperty("--sb", bars[1] + "px"); }
mount(App, { target: document.getElementById("app")! });
