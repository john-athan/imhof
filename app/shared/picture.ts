// The picture of a walk, drawn from what is known about it: the land in profile, the clouds at the forecast's own heights, where rain turns
// to snow, what lies on the ground, the light of the hour, the wind, and the numbers where they belong. One SVG as text, no DOM and no net.
// Only what the data says is drawn: no trees, no hills behind, no weather for looks.
import { along, cloudRuns, gist, span, type Ahead, type Profile } from "./ahead";
import type { Daylight } from "./daylight";
import { clock, minutes } from "./format";
import type { Pt } from "./geo";
import { lang, t } from "./i18n";
import type { Palette } from "./light";
import { phase } from "./moon";
import { sun } from "./sun";

/** `times` in ms, one for each point of the profile. `goals` by metres along the way. `drive` in seconds, to the car park. */
export type Scene = { profile: Profile; times: number[]; at: Pt; ahead: Ahead[] | null; day: Daylight | null; up: number; down: number; length: number; goals: { m: number; name: string }[]; drive?: number; trail?: { sac: number | null; path: number; paved: number; known: boolean } | null; look: Palette };

const W = 360, G = 236, TOP = 112;
const esc = (x: string) => x.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), f1 = (n: number) => String(Math.round(n * 10) / 10);
const height = (m: number) => `${Math.round(m).toLocaleString(lang() === "de" ? "de-DE" : "en-US")} m`, near = (m: number) => height(Math.round(m / 50) * 50);
export function mix(a: string, b: string, u: number): string { const n = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16), k = Math.min(1, Math.max(0, u)); return "#" + [1, 3, 5].map(i => Math.round(n(a, i) + (n(b, i) - n(a, i)) * k).toString(16).padStart(2, "0")).join(""); }
const SKY: [number, string][] = [[-12, "#141f3a"], [-6, "#2f3d66"], [-1, "#b58a94"], [3, "#eec39c"], [9, "#b3d4ea"], [30, "#86bfea"]];
/** The clear sky for a height of the sun, in degrees. */
export function skyColor(alt: number): string { const i = SKY.findIndex(x => x[0] >= alt); if (i < 0) return SKY[SKY.length - 1][1]; if (!i) return SKY[0][1]; const [a, b] = [SKY[i - 1], SKY[i]]; return mix(a[1], b[1], (alt - a[0]) / (b[0] - a[0])); }
const daytime = (alt: number) => Math.min(1, Math.max(0, (alt + 9) / 14));
/** The same scatter every time. */
const noise = (i: number, j: number) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); };

type Box = { x: number; y: number; w: number; h: number };
const over = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** Barlow is a narrow face: wide enough for every word it sets, so a chip is never too small. */
const wide = (s: string, size: number) => s.length * size * .51;
export const CAR = "M5 16.5V12l2-5.5h10l2 5.5v4.5M3.5 12.2h17v5.3h-17ZM6 17.5v2M18 17.5v2M7 14.8h1.5M15.5 14.8H17";

export function picture(s: Scene): string {
  const { profile: p, times, day, look } = s, n = p.length - 1, total = p[n][0] || 1, es = p.map(x => x[1]), lo = Math.min(...es), hi = Math.max(...es), rise = Math.max(120, hi - lo), peak = es.indexOf(hi);
  const X = (m: number) => m / total * W, Y = (e: number) => G - 8 - (e - lo) / rise * (G - 8 - TOP), E = (y: number) => lo + (G - 8 - y) / (G - 8 - TOP) * rise, ceiling = E(0);
  const way = s.ahead ? p.map(([m, e]) => ({ ...along(s.ahead!, m), e })) : null, sum = s.ahead ? span(s.ahead, p) : null, told = s.ahead ? gist(s.ahead, p) : null;
  const idx = (x: number) => Math.min(n, Math.max(0, Math.round(x / W * n))), when = (ms: number) => { const i = times.findIndex(x => x >= ms); return X(p[i < 0 ? n : i][0]); };
  const ridge = p.map(([m, e]) => `${f1(X(m))},${f1(Y(e))}`).join(" "), wet = !!sum && (sum.rain > 0 || sum.snow > 0), alt = (ms: number) => sun(new Date(ms), s.at[1], s.at[0]).altitude, out: string[] = [], defs: string[] = [];

  // the light, from the first hour on the left to the last on the right; under a closed deck it turns grey
  const cover = (i: number) => (way ? Math.max(0, ...way[i].decks.filter(d => d.top > way[i].e).map(d => d.cover)) : 0);
  const hours = Array.from({ length: 13 }, (_, k) => { const i = Math.round(k / 12 * n), a = alt(times[i]), light = daytime(a); return { o: p[i][0] / total, sky: mix(skyColor(a), mix("#1b2436", "#b4c0c9", light), cover(i) * .85), cloud: mix("#46526a", "#f7f9fa", light) }; });
  const across = (id: string, k: "sky" | "cloud") => `<linearGradient id="${id}">${hours.map(h => `<stop offset="${f1(h.o * 100)}%" stop-color="${h[k]}"/>`).join("")}</linearGradient>`;
  defs.push(across("pic-sky", "sky"), across("pic-cloud", "cloud"), `<linearGradient id="pic-haze" x2="0" y2="1"><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".38"/></linearGradient>`, `<clipPath id="pic-air"><rect width="${W}" height="${G}"/></clipPath>`);
  out.push(`<rect width="${W}" height="${G}" fill="url(#pic-sky)"/><rect width="${W}" height="${G}" fill="url(#pic-haze)"/>`);

  const taken: Box[] = [], words: string[] = [];
  /** Sets a chip as near to its place as it fits: on no other, and off the line of the way where that can be had. */
  const chip = (text: string, x: number, y: number, o: { bold?: boolean; icon?: string } = {}) => {
    const w = wide(text, 12.5) + 12 + (o.icon ? 19 : 0), h = 19; let best: Box | null = null, least = Infinity;
    for (let by = 4; by <= G - h - 3; by += 5) for (let bx = 4; bx <= W - w - 4; bx += 5) {
      const b = { x: bx, y: by, w, h }, far = Math.hypot(bx + w / 2 - x, (by + h / 2 - y) * 1.3); if (far >= least || taken.some(q => over({ x: b.x - 3, y: b.y - 3, w: w + 6, h: h + 6 }, q) > 0)) continue;
      let cut = 0; for (let i = idx(bx); i <= idx(bx + w); i++) { const r = Y(es[i]); if (r > by - 3 && r < by + h + 3) cut++; }
      if (far + cut * 5 < least) { least = far + cut * 5; best = b; }
    }
    if (!best) return; taken.push(best);
    words.push(`<rect x="${best.x}" y="${best.y}" width="${f1(w)}" height="${h}" rx="6" fill="var(--paper)" opacity=".88"/>${o.icon ? `<path d="${o.icon}" transform="translate(${best.x + 5} ${best.y + 1.5}) scale(.66)" fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round"/>` : ""}<text x="${f1(best.x + (o.icon ? 19 : 0) + (w - (o.icon ? 19 : 0)) / 2)}" y="${best.y + 14}" text-anchor="middle" font-weight="${o.bold ? 700 : 500}">${esc(text)}</text>`);
  };

  // sun and Moon hang at the hour they stand highest while you are out
  const top = times.reduce((b, ms) => { const a = alt(ms); return a > b.a ? { a, ms } : b; }, { a: -90, ms: times[0] }), grey = way ? way.reduce((a, _, i) => a + cover(i), 0) / way.length : 0; let shine: { x: number; y: number } | null = null, night: { x: number; y: number } | null = null;
  if (top.a > 0) {
    shine = { x: Math.min(W - 26, Math.max(26, when(top.ms))), y: 62 - Math.min(60, top.a) / 60 * 36 };
    out.push(`<g data-k="sun" opacity="${f1(1 - .7 * grey)}"><circle cx="${f1(shine.x)}" cy="${f1(shine.y)}" r="21" fill="#fff3c4" opacity=".55"/><circle cx="${f1(shine.x)}" cy="${f1(shine.y)}" r="12.5" fill="#ffc93c"/></g>`); taken.push({ x: shine.x - 14, y: shine.y - 14, w: 28, h: 28 });
  }
  if (day?.moon?.up) {
    const ms = (day.moon.up[0] + day.moon.up[1]) / 2, q = phase(new Date(ms)), r = 10, k = (1 - 2 * q.lit) * r; night = { x: Math.min(W - 20, Math.max(20, when(ms))), y: 34 };
    out.push(`<g data-k="moon" transform="translate(${f1(night.x)} 34)${q.waxing ? "" : " scale(-1 1)"}"><circle r="${r}" fill="#5c6886"/><path d="M0-${r}A${r} ${r} 0 0 1 0 ${r}A${f1(Math.abs(k))} ${r} 0 0 ${k > 0 ? 0 : 1} 0-${r}" fill="#f4efdc"/></g>`); taken.push({ x: night.x - 12, y: 22, w: 24, h: 24 });
  }

  // clouds: the edges are the forecast's, the puffs only bite into them
  const puffs = (l: { i: number; base: number; top: number }[]) => {
    const at = (k: number, e: "base" | "top") => ({ x: X(p[l[k].i][0]), y: Math.min(G + 20, Math.max(-20, Y(l[k][e]))) }), pick: number[] = [0]; for (let k = 1; k < l.length; k++) if (at(k, "top").x - at(pick[pick.length - 1], "top").x >= 24) pick.push(k); if (pick[pick.length - 1] !== l.length - 1) pick.push(l.length - 1);
    const thick = Math.min(...pick.map(k => at(k, "base").y - at(k, "top").y)), deep = Math.min(7, Math.max(0, thick / 4)), a = pick.map(k => at(k, "top")), b = pick.map(k => at(k, "base")).reverse(), go = (q: { x: number; y: number }[], d: number) => q.slice(1).map((e, i) => `Q${f1((q[i].x + e.x) / 2)} ${f1((q[i].y + e.y) / 2 - d)} ${f1(e.x)} ${f1(e.y + d)}`).join("");
    return `M${f1(a[0].x)} ${f1(a[0].y + deep)}${go(a, deep)}L${f1(b[0].x)} ${f1(b[0].y - deep / 2)}${go(b, -deep / 2)}Z`;
  };
  const clouds = way ? cloudRuns(way.map(w => w.decks)).filter(r => r.at.length > 1).map(r => ({ d: puffs(r.at), cover: r.cover })) : [], veil = (o: number) => clouds.map(c => `<path data-k="cloud" d="${c.d}" fill="url(#pic-cloud)" opacity="${f1(o * (.4 + .6 * c.cover))}"/>`).join("");
  out.push(`<g clip-path="url(#pic-air)">${veil(.9)}</g>`);

  // the land: green below, bare above, darker the steeper it is
  const g = (i: number) => { const a = Math.max(0, i - 3), b = Math.min(n, i + 3); return Math.abs(es[b] - es[a]) / (p[b][0] - p[a][0] || 1); };
  defs.push(`<linearGradient id="pic-land" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${f1(Y(2400))}" y2="${f1(Y(600))}"><stop offset="0" stop-color="${look.rock}"/><stop offset=".4" stop-color="${look.grass}"/><stop offset="1" stop-color="${look.wood}"/></linearGradient>`, `<linearGradient id="pic-steep">${Array.from({ length: 41 }, (_, k) => { const i = Math.round(k / 40 * n); return `<stop offset="${f1(k * 2.5)}%" stop-color="#2c4148" stop-opacity="${Math.min(.42, g(i) * .9).toFixed(2)}"/>`; }).join("")}</linearGradient>`);
  const land = `0,${G} ${ridge} ${W},${G}`; out.push(`<polygon points="${land}" fill="url(#pic-land)"/><polygon points="${land}" fill="url(#pic-steep)"/>`);
  if (way && sum && sum.lying[1] >= .01) { const deep = (i: number) => (way[i].lying < .01 ? 0 : 4 + Math.min(12, way[i].lying * 20)); out.push(`<polygon data-k="lying" points="${ridge} ${p.map(([m, e], i) => `${f1(X(m))},${f1(Math.min(G, Y(e) + deep(i)))}`).reverse().join(" ")}" fill="#fff"/>`); }
  out.push(`<g clip-path="url(#pic-air)">${veil(.6)}</g>`);

  // what falls: out of the cloud down to the ground, flakes above the snowfall limit and drops below it, thicker where more comes down
  if (way && wet) {
    const drops: string[] = [], flakes: string[] = [];
    for (let i = 0; i * 11 < W; i++) for (let j = 0; j * 15 < G; j++) {
      const x = i * 11 + noise(i, j) * 9, y = j * 15 + noise(j, i + 40) * 12, w = way[idx(x)], e = E(y); if (w.rate < .1 || noise(i + 9, j + 5) > .3 + w.wet || y > Y(w.e) - 7 || (w.decks.length && e > Math.max(...w.decks.map(d => d.top)))) continue;
      if (e > w.melt) flakes.push(`M${f1(x - 2.6)} ${f1(y)}h5.2M${f1(x - 1.3)} ${f1(y - 2.3)}l2.6 4.6M${f1(x + 1.3)} ${f1(y - 2.3)}l-2.6 4.6`); else drops.push(`M${f1(x)} ${f1(y)}l-2 7`);
    }
    if (drops.length) out.push(`<path data-k="rain" d="${drops.join("")}" stroke="#2a6fb8" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".8"/>`);
    if (flakes.length) out.push(`<path data-k="flakes" d="${flakes.join("")}" stroke="#4f7196" stroke-width="1.1" stroke-linecap="round" fill="none"/>`);
  }
  const limit = way && wet ? way.map((w, i) => ({ i, y: Y(w.melt) })).filter(q => q.y > 6 && q.y < G) : [];
  if (limit.length > 1) { let d = "", last = -2; for (const q of limit) { d += `${q.i === last + 1 ? "L" : "M"}${f1(X(p[q.i][0]))} ${f1(q.y)}`; last = q.i; } out.push(`<path data-k="limit" d="${d}" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="6 4" opacity=".65"/>`); }

  // sunrise and sunset, when you are out for them
  const edges = day && day.down < day.to - day.from - 1000 ? ([["☀", day.rise], ["☾", day.set]] as const).filter((x): x is ["☀" | "☾", number] => x[1] !== null) : [];
  for (const [, ms] of edges) out.push(`<path data-k="edge" d="M${f1(when(ms))} 0V${f1(Y(es[idx(when(ms))]))}" stroke="var(--paper)" stroke-width="1.5" stroke-dasharray="2 4" opacity=".8"/>`);

  out.push(`<polyline points="${ridge}" fill="none" stroke="var(--paper)" stroke-width="5" stroke-linejoin="round" opacity=".8"/><polyline data-k="way" points="${ridge}" fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-linejoin="round"/>`);
  // the windsock hangs where it blows hardest, and stands out straight from 50 km/h on
  let sock: { x: number; y: number } | null = null;
  if (sum && sum.gusts.most >= 15) {
    let x = when(sum.gusts.at); if (Math.abs(x - X(p[peak][0])) < W * .12) x = X(p[peak][0]); x = Math.min(W - 34, Math.max(16, x)); const y = Y(es[idx(x)]), a = 78 * (1 - Math.min(1, sum.gusts.most / 50)); sock = { x: x + 18, y: y - 22 };
    out.push(`<g data-k="sock" transform="translate(${f1(x)} ${f1(y)})"><path d="M0 0V-30" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="round"/><g transform="translate(0 -26) rotate(${f1(a)})"><path d="M0-4.5 24-2V2L0 4.500Z" fill="#fff"/><path d="M0-4.5 6-3.900V3.900L0 4.500ZM12-3.2 18-2.600V2.600L12 3.200Z" fill="#e2572b"/></g></g>`); taken.push({ x: x - 3, y: y - 34, w: 30, h: 34 });
  }
  const goals = s.goals.map(q => { const i = idx(X(q.m)); return { ...q, i, x: X(p[i][0]), y: Y(es[i]) }; }), named = goals.find(q => hi - es[q.i] < 40 && Math.abs(q.i - peak) < n * .04);
  for (const q of goals) { out.push(`<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="5.5" fill="var(--accent)" stroke="var(--paper)" stroke-width="2.5"/>`); taken.push({ x: q.x - 6, y: q.y - 6, w: 12, h: 12 }); }
  for (const x of [0, W]) out.push(`<circle cx="${x ? W - 6 : 6}" cy="${f1(Y(es[x ? n : 0]))}" r="4.5" fill="var(--paper)" stroke="var(--accent)" stroke-width="2.5"/>`);

  // the numbers, the more important ones first: each takes the free place next to what it names
  for (const q of goals) chip(`${q.name} ${height(q === named ? hi : es[q.i])}`, q.x, q.y - (sock && Math.abs(sock.x - 18 - q.x) < 12 ? 46 : 20), { bold: true });
  if (!named) chip(height(hi), X(p[peak][0]), Y(hi) - (sock && Math.abs(sock.x - 18 - X(p[peak][0])) < 12 ? 46 : 18), { bold: true });
  if (s.drive) chip(minutes(s.drive), 34, Y(es[0]) - 20, { icon: CAR });
  if (way && told && sum) {
    const seen = way.findIndex(w => w.decks.some(d => d.base < ceiling && d.top > lo)), from = told.inside ? told.inside.h : sum.base;
    if (from !== null) { const i = seen < 0 ? n >> 2 : told.inside ? way.findIndex(w => w.at >= told.inside!.from) : seen; chip(`☁ ${t("pic.clouds", { h: near(from) })}`, X(p[Math.max(0, i)][0]) + 20, Math.max(16, Y(from) - 16)); }
    else if (told.under !== null) chip(`☁ ${t("pic.under", { h: near(told.under) })}`, W / 4, Y(told.under) + 14);
    const first = told.wet ? when(told.wet.at) : 0, some = (v: number, unit: string) => (v < 1 ? `<1 ${unit}` : `${Math.round(v)} ${unit}`);
    if (sum.rain > 0) { const i = way.findIndex(w => w.rate >= .1 && w.e <= w.melt); chip(`☂ ${some(sum.rain, "mm")}`, Math.max(first, X(p[Math.max(0, i)][0])) + 24, Y(es[Math.max(0, i)]) - 36); }
    if (sum.snow > 0) { const i = way.findIndex(w => w.rate >= .1 && w.e > w.melt); chip(`❄ ${some(sum.snow, "cm")}`, X(p[Math.max(0, i)][0]), Y(es[Math.max(0, i)]) - 34); }
    if (limit.length > 1) { const q = limit[Math.floor(limit.length * .85)]; chip(t("pic.limit", { h: near(way[q.i].melt) }), X(p[q.i][0]), q.y - 13); }
    if (sum.lying[1] >= .01) { const i = way.reduce((b, w, k) => (w.lying > way[b].lying ? k : b), 0); chip(t("pic.lying", { n: Math.round(sum.lying[1] * 100) }), X(p[i][0]), Y(es[i]) + 28); }
    if (sock) chip(t("way.gustsShort", { n: Math.round(sum.gusts.most) }), sock.x + 48, sock.y);
  }
  for (const [k, ms] of edges) chip(`${k} ${clock(ms)}`, when(ms), 60);
  if (shine) { const uv = sum?.uv?.most ?? day?.uv.most ?? 0, text = [day && day.sunny !== null && grey < .5 ? (day.sunny < 150000 ? t("pic.shade") : t("pic.sunny", { d: minutes(Math.round(day.sunny / 300000) * 300) })) : "", uv >= 2.5 ? `UV ${Math.round(uv)}` : ""].filter(Boolean).join(", "); if (text) chip(text, shine.x + (shine.x > W / 2 ? -60 : 60), shine.y); }
  if (night && day?.moon) chip(t("way.lit", { n: Math.round(day.moon.lit * 100) }), night.x + (night.x > W / 2 ? -60 : 60), night.y);

  // under the ground: the hours with their warmth, the climb, and what is underfoot
  const at = p[peak][0] / total, marks = [0, ...(at > .3 && at < .7 ? [peak] : []), n], foot: string[] = [];
  marks.forEach((i, k) => foot.push(`<text x="${k === 0 ? 8 : k === marks.length - 1 ? W - 8 : f1(X(p[i][0]))}" y="${G + 18}" text-anchor="${k === 0 ? "start" : k === marks.length - 1 ? "end" : "middle"}" font-size="13.5">${clock(times[i])}${way ? ` <tspan font-weight="700">${Math.round(way[i].temp) || 0}°</tspan>` : ""}</text>`));
  const km = `${(s.length / 1000).toFixed(s.length < 9950 ? 1 : 0).replace(".", lang() === "de" ? "," : ".")} km`, line = (a: number, b: number) => `<path d="M${a} ${G + 34}H${b}" stroke="var(--line)" stroke-width="1.5"/>`, arrow = (x: number, d: string) => `<path d="M${x} ${G + 34}${d}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  foot.push(arrow(10, "m0 5 9-9m-6 0h6v6"), `<text x="25" y="${G + 38.5}" font-size="13.5" font-weight="600">${height(s.up)}</text>`, line(84, W / 2 - 30), `<text x="${W / 2}" y="${G + 38.5}" text-anchor="middle" font-size="13.5" font-weight="600">${km}</text>`, line(W / 2 + 30, W - 84), `<text x="${W - 25}" y="${G + 38.5}" text-anchor="end" font-size="13.5" font-weight="600">${height(s.down)}</text>`, arrow(W - 19, "m0-4 9 9m-6 0h6v-6"));
  const q = s.trail; let H = G + 48;
  if (q) {
    const y = G + 53, [a, b] = !q.sac ? ["#8a949b", "#8a949b"] : q.sac === 1 ? ["#f2c230", "#f2c230"] : q.sac < 4 ? ["#d3382c", "#fff"] : ["#2762b8", "#fff"]; H = G + (q.known ? 82 : 78); // the blazes the alpine clubs paint: yellow, white-red-white, white-blue-white
    foot.push(`<g data-k="blaze"><rect x="8" y="${y}" width="28" height="18" rx="3" fill="${b}" stroke="var(--line)"/><rect x="8" y="${y + (b === "#fff" ? 6 : 0)}" width="28" height="${b === "#fff" ? 6 : 18}" ${b === "#fff" ? "" : `rx="3"`} fill="${a}"/></g><text x="42" y="${y + 14}" font-size="14" font-weight="700">${q.sac ? "T" + q.sac : "T?"}</text>`);
    if (q.known) ([["hike.trails", q.path, "#a8713a"], ["hike.tar", q.paved, "#7b8791"]] as const).forEach(([k, v, c], i) => { const x = 78 + i * 142, w = 132; foot.push(`<text x="${x}" y="${y + 9}">${esc(t(k, { n: Math.round(v * 100) }))}</text><rect x="${x}" y="${y + 15}" width="${w}" height="5" rx="2.5" fill="var(--line)"/><rect data-k="share" x="${x}" y="${y + 15}" width="${f1(Math.min(1, v) * w)}" height="5" rx="2.5" fill="${c}"/>`); });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" font-size="12.5" fill="var(--ink)" aria-hidden="true"><defs>${defs.join("")}</defs><rect width="${W}" height="${H}" fill="var(--paper2)"/>${out.join("")}${words.join("")}${foot.join("")}</svg>`;
}
