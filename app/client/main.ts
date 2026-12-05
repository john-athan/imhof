import { mount } from "svelte";
import App from "./App.svelte";
import { lang } from "../shared/i18n";
document.documentElement.lang = lang();
const bars = (globalThis as any).ImhofShell?.bars?.().split(",");
if (bars && bars[0] !== "0") { const r = document.documentElement.style; r.setProperty("--st", bars[0] + "px"); r.setProperty("--sb", bars[1] + "px"); }
mount(App, { target: document.getElementById("app")! });
