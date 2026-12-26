// The daylight of a way in words: warnings where the sun is down or burns, and the short form for a list.
import { burns, daylight, nightly, tight, uvLevel, type Daylight } from "../../shared/daylight";
import type { Pt } from "../../shared/geo";
import { clock, minutes } from "../../shared/format";
import { t } from "../../shared/i18n";
import { hourText } from "./actions";

const time = (ms: number) => minutes(Math.max(300, Math.round(ms / 300000) * 300));
/** The day at one place, for a start and a time that have no way yet. */
export const between = (at: Pt, from: number, to: number) => daylight([{ at, e: 0, t: from }, { at, e: 0, t: to }]);
export function moonText(d: Daylight): string {
  const m = d.moon; if (!m) return ""; if (!m.up || m.lit < .08) return t("day.noMoon");
  const n = Math.round(m.lit * 100), [a, b] = m.up, late = a > m.night[0] + 600000, gone = b < m.night[1] - 600000;
  return late ? t("day.moonFrom", { t: clock(a), n }) : gone ? t("day.moonTo", { t: clock(b), n }) : t("day.moonUp", { n });
}
/** What to know about the light, nothing where it lasts. `before`: seconds on the road before the way begins. */
export function nightText(d: Daylight | null, before = 0): string {
  if (!d) return ""; if (tight(d)) return t("day.tight", { d: time(d.spare!) }); if (!nightly(d)) return "";
  const out: string[] = [], whole = d.down > (d.to - d.from) * .995, by = d.latest === null ? 0 : Math.floor((d.latest - before * 1000) / 300000) * 300000;
  if (whole) out.push(t("day.whole"), d.rise ? t("day.riseAt", { t: clock(d.rise) }) : "");
  else { if (d.rise && d.rise - d.from >= 300000) out.push(t("day.early", { t: clock(d.rise), d: time(d.rise - d.from) })); if (d.set && d.to - d.set >= 300000) out.push(t("day.late", { t: clock(d.set), d: time(d.to - d.set) })); }
  out.push(t("day.lamp"), moonText(d)); if (!whole && by > Date.now()) out.push(t("day.leaveBy", { t: hourText(by) }));
  return out.filter(Boolean).join(" ");
}
export const nightShort = (d: Daylight) => (nightly(d) ? t("day.short", { d: time(d.down) }) : "");
export const uvWord = (uv: number) => `${Math.round(uv)}, ${t("uv." + uvLevel(uv))}`;
export const uvText = (uv: { most: number; at: number } | null, lying = 0) => (uv && burns(uv.most, lying) ? [t("uv.warn", { n: uvWord(uv.most), t: clock(uv.at) }), lying >= .05 ? t("uv.snow") : ""].filter(Boolean).join(" ") : "");
