// Records what the guide says (shared/voice.ts) into vendor/voice/*.ogg with Kokoro, through peppermint's own files:
// its vendored bundle, its worker and its pinned, checksummed model (server/voice.ts). Writes files, plays nothing.
//   bun tools/voice.ts <folder for the model and raw wavs> [--only prefix]
import { createRequire } from "node:module";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { clips } from "../shared/voice";

const work = process.argv[2]; if (!work) { console.error("usage: bun tools/voice.ts <work folder> [--only prefix]"); process.exit(1); }
const only = process.argv[process.argv.indexOf("--only") + 1], filter = process.argv.includes("--only") ? only : "";
mkdirSync(work, { recursive: true }); process.env.PEPPERMINT_DB = join(work, "unused.db");
const pm = join(homedir(), "sideprojects/peppermint/app"), out = join(import.meta.dir, "../vendor/voice"); mkdirSync(out, { recursive: true });
const { serveVoice, setVoiceBundle } = await import(join(pm, "server/voice.ts")); setVoiceBundle(join(pm, "vendor/kokoro.web.js"));
const todo = Object.entries(clips()).filter(([k]) => k.startsWith(filter) && !existsSync(join(out, `${k}.ogg`)));
console.log(todo.length, "to record");
const PORT = 4399, origin = `http://127.0.0.1:${PORT}`; let done = 0; const bad: string[] = [];
const server = Bun.serve({ port: PORT, hostname: "127.0.0.1", maxRequestBodySize: 1 << 26, idleTimeout: 255, async fetch(r) {
  const u = new URL(r.url);
  if (u.pathname === "/worker.js") return new Response(Bun.file(join(pm, "client/voice-worker.js")), { headers: { "content-type": "text/javascript" } });
  if (u.pathname.startsWith("/voice/")) return serveVoice(r, u.pathname.slice(7));
  if (u.pathname === "/clip") {
    const name = u.searchParams.get("n")!, rate = Number(u.searchParams.get("r")), f32 = new Float32Array(await r.arrayBuffer()), wav = join(work, `${name}.f32`);
    const flat = Number(u.searchParams.get("f")); if (!(flat < .75)) { bad.push(`${name} flatness ${flat}`); return new Response("bad"); }
    writeFileSync(wav, f32);
    // trim the silence at both ends, even out the loudness, keep it small
    const p = Bun.spawnSync(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", String(rate), "-ac", "1", "-i", wav, "-af", "silenceremove=start_periods=1:start_threshold=-48dB,areverse,silenceremove=start_periods=1:start_threshold=-48dB,areverse,apad=pad_dur=0.08,loudnorm=I=-16:TP=-1.5:LRA=7", "-ar", "48000", "-c:a", "libopus", "-b:a", "28k", join(out, `${name}.ogg`)]);
    if (p.exitCode) bad.push(`${name} ffmpeg ${p.stderr}`); if (++done % 50 === 0) console.log(done); return new Response("ok");
  }
  return new Response("<!doctype html>", { headers: { "content-type": "text/html" } });
} });
const pp = createRequire(join(homedir(), "sideprojects/laser-bench/"))("puppeteer-core");
const b = await pp.launch({ executablePath: process.env.CHROME, headless: true, protocolTimeout: 3_600_000, args: ["--mute-audio", "--use-angle=metal", "--enable-unsafe-webgpu", "--enable-features=WebGPU"] });
let r: string; try { const p = await b.newPage(); await p.goto(origin + "/");
r = await p.evaluate((todo: [string, string][], origin: string) => new Promise<string>(ok => {
  const w = new Worker("/worker.js", { type: "module" }); let left = todo.length; const errs: string[] = [];
  w.onmessage = async ({ data }) => {
    if (data.type === "audio") { await fetch(`/clip?n=${data.id}&r=${data.rate}&f=${data.check.flatness}`, { method: "POST", body: data.samples.buffer }); if (--left === 0) ok(errs.join("; ") || "fine"); }
    if (data.type === "error") { errs.push(`${data.id ?? "load"}: ${data.message}`); if (!data.id) ok(errs.join("; ")); else if (--left === 0) ok(errs.join("; ")); }
  };
  w.postMessage({ type: "load", base: origin + "/voice/v2/" }); for (const [id, text] of todo) w.postMessage({ type: "say", id, text, voice: "af_heart" });
}), todo, origin); } finally { await b.close(); server.stop(true); } // a failed page must not leave Chrome and the port behind
console.log(r, done, "recorded", bad.length ? bad : ""); process.exit(bad.length ? 1 : 0);
