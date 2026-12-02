// opening_hours as OpenStreetMap writes it: days, spans over midnight, several rules, off, PH, months, 24/7. A rule it
// cannot read makes the whole answer "unknown": the raw text is then shown instead of a guess.
export type State = { open: boolean; until: Date | null; soon: boolean };
const D = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"], MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
type Rule = { days: boolean[] | null; ph: boolean | null; months: boolean[] | null; dates: Set<string> | null; spans: [number, number][]; off: boolean };

function range(list: string[], expr: string): boolean[] | null {
  const out = list.map(() => false);
  for (const part of expr.split(",")) {
    const [a, b] = part.trim().split("-").map(s => list.indexOf(s.trim()));
    if (a < 0 || b === -1) return null;
    if (b === undefined) out[a] = true; else for (let i = a; ; i = (i + 1) % list.length) { out[i] = true; if (i === b) break; }
  }
  return out;
}
function parseRule(text: string): Rule | null {
  let s = text.trim().replace(/"[^"]*"/g, "").replace(/\bopen\b/, "").trim(); if (!s) return null;
  const r: Rule = { days: null, ph: null, months: null, dates: null, spans: [], off: false };
  if (/^24\/7$/.test(s)) { r.spans = [[0, 1440]]; return r; }
  if (/\b(off|closed)$/.test(s)) { r.off = true; s = s.replace(/\b(off|closed)$/, "").trim(); }
  const time = /(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})(\+)?/g;
  const first = s.search(/\d{1,2}:\d{2}/); let head = first < 0 ? s : s.slice(0, first), tail = first < 0 ? "" : s.slice(first);
  if (tail) {
    if (tail.replace(time, "").replace(/[\s,]/g, "")) return null;
    for (const m of tail.matchAll(time)) { const t = (x: string) => { const [h, mi] = x.split(":").map(Number); return h * 60 + mi; }; let a = t(m[1]), b = t(m[2]); if (b <= a) b += 1440; r.spans.push([a, b]); }
  }
  head = head.replace(/:\s*$/, "").trim();
  // "Dec 24,25,31" or "Dec 24-26": single dates of the year
  const dd = /^((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)) (\d{1,2}(?:\s*[-,]\s*\d{1,2})*)$/.exec(head);
  if (dd) { r.dates = new Set(); const m = MON.indexOf(dd[1]) + 1; for (const p of dd[2].split(",")) { const [a, b] = p.split("-").map(Number); for (let i = a; i <= (b ?? a); i++) r.dates.add(`${m}-${i}`); } head = ""; }
  const mm = /^((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s*[-,]\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))*)\b:?\s*/.exec(head);
  if (mm) { r.months = range(MON, mm[1]); if (!r.months) return null; head = head.slice(mm[0].length).trim(); }
  if (head) {
    const parts = head.split(",").map(x => x.trim()).filter(Boolean), ph = parts.filter(x => x === "PH" || x === "SH"), days = parts.filter(x => x !== "PH" && x !== "SH");
    if (ph.includes("PH")) r.ph = true;
    if (days.length) { r.days = range(D, days.join(",")); if (!r.days) return null; } else if (ph.length) r.days = D.map(() => false);
  }
  if (!r.off && !r.spans.length) { if (!r.days && !r.months && !r.dates) return null; r.spans = [[0, 1440]]; }
  return r;
}
export function parse(text: string): Rule[] | null {
  if (/sunrise|sunset|dawn|dusk|week|easter|\[|\|/.test(text)) return null;
  // "Mo-Fr 08:00-12:00, Sa 09:00-11:00": a comma before a day starts a new rule too
  const parts = text.replace(/,\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)[\s,-][^;]*\d{1,2}:\d{2})/g, (m, at, all) => (/\d{1,2}:\d{2}\+?\s*$/.test(all.slice(0, at)) ? ";" : m)).split(";").filter(x => x.trim());
  const rules = parts.map(parseRule);
  return rules.length && rules.every(Boolean) ? rules as Rule[] : null;
}
function easter(y: number): Date { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1); }
/** Public holidays, Germany's common ones plus Bavaria's. Enough to say "check" on the right days. */
export function holiday(d: Date): boolean {
  const md = `${d.getMonth() + 1}-${d.getDate()}`;
  if (["1-1", "1-6", "5-1", "8-15", "10-3", "11-1", "12-25", "12-26"].includes(md)) return true;
  const n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - easter(d.getFullYear()).getTime()) / 86400000);
  return [-2, 1, 39, 50, 60].includes(n);
}
/** The spans of one calendar day in minutes. A later rule replaces an earlier one for the days it names. */
export function spansOn(rules: Rule[], day: Date): [number, number][] {
  const wd = (day.getDay() + 6) % 7, ph = holiday(day); let out: [number, number][] = [], named = false;
  for (const r of rules) {
    if (r.months && !r.months[day.getMonth()]) continue;
    if (r.dates && !r.dates.has(`${day.getMonth() + 1}-${day.getDate()}`)) continue;
    const hit = r.dates ? true : ph && r.ph ? true : r.days ? r.days[wd] : true;
    if (!hit) continue;
    if (ph && named && !r.ph) continue;
    out = r.off ? [] : r.spans; if (ph && r.ph) named = true;
  }
  return out;
}
export function stateAt(text: string, now: Date): State | null {
  const rules = parse(text); if (!rules) return null;
  const t = now.getHours() * 60 + now.getMinutes(), day = (k: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + k);
  const at = (k: number, m: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, 0, m);
  const all: [number, number][] = []; for (let k = -1; k <= 7; k++) for (const [a, b] of spansOn(rules, day(k))) all.push([a + k * 1440, b + k * 1440]);
  all.sort((x, y) => x[0] - y[0]);
  const merged: [number, number][] = []; for (const s of all) { const l = merged[merged.length - 1]; if (l && s[0] <= l[1]) l[1] = Math.max(l[1], s[1]); else merged.push([s[0], s[1]]); }
  for (const [a, b] of merged) {
    if (t >= a && t < b) return { open: true, until: b - t > 6 * 1440 ? null : at(0, b), soon: b - t <= 45 };
    if (a > t) return { open: false, until: at(0, a), soon: a - t <= 45 };
  }
  return { open: false, until: null, soon: false };
}
const DE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
export function week(text: string, now: Date): { day: string; text: string; today: boolean }[] | null {
  const rules = parse(text); if (!rules) return null;
  const f = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return Array.from({ length: 7 }, (_, k) => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k), s = spansOn(rules, d); return { day: DE[(d.getDay() + 6) % 7], today: k === 0, text: !s.length ? "geschlossen" : s.map(([a, b]) => (a === 0 && b === 1440 ? "rund um die Uhr" : `${f(a)}\u2013${f(b)}`)).join(", ") }; });
}
