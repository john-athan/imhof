// The guide: takes positions, says where on the route we are, what comes next and when to speak. No DOM, no clock of
// its own, so a whole drive can be tested as a list of fixes.
import { snap, type Pt } from "./geo";
import type { Route, Step } from "./routes";
import { bucket, turnOf } from "./voice";

export type Fix = { at: Pt; acc: number; speed: number | null; heading: number | null; time: number };
export type Progress = { at: Pt; bearing: number; along: number; left: number; timeLeft: number; step: number; next: Step | null; toNext: number; then: Step | null; stray: boolean; off: boolean; arrived: boolean; say: string[] }; // say: clip names, see voice.ts

export class Guide {
  private along = 0; private strays = 0; private said = new Map<number, number>(); private started = false;
  constructor(readonly route: Route) {}
  /** Metres before the turn at which it is announced: early, then at the turn. */
  private stages(speed: number): [number, number] {
    if (this.route.mode === "pedestrian") return [60, 18];
    if (this.route.mode === "bicycle") return [140, 35];
    return [Math.max(250, Math.min(1500, speed * 32)), Math.max(45, speed * 5)];
  }
  update(f: Fix): Progress {
    const r = this.route, v = f.speed ?? (r.mode === "pedestrian" ? 1.3 : r.mode === "bicycle" ? 4.5 : 10);
    // look a little behind and as far ahead as one could have come; on the first fix, anywhere
    let s = snap(r.line, r.len, f.at, this.started ? this.along - 60 : 0, this.started ? this.along + 250 + v * 20 : Infinity);
    const limit = Math.max(r.mode === "auto" ? 38 : 28, f.acc * 1.4);
    if (s.off > limit && this.started) { const any = snap(r.line, r.len, f.at); if (any.off < limit * .6 && any.along > this.along) s = any; }
    const stray = s.off > limit; this.strays = stray ? this.strays + 1 : 0; this.started = true;
    if (!stray) this.along = s.along;
    const total = r.len[r.len.length - 1], left = Math.max(0, total - this.along), say: string[] = [];
    let i = r.steps.length - 1; while (i > 0 && r.len[r.steps[i].at] > this.along + 2) i--;
    const next = r.steps[i + 1] ?? null, toNext = next ? Math.max(0, r.len[next.at] - this.along) : left;
    const ahead = r.steps.slice(i + 1).reduce((a, b) => a + b.time, 0), cur = r.steps[i], curLen = next ? Math.max(1, r.len[next.at] - r.len[cur.at]) : 1;
    const timeLeft = ahead + cur.time * Math.min(1, toNext / curLen);
    const arrived = left < (r.mode === "auto" ? 25 : 12) && !stray;
    if (!stray && !arrived && next) {
      const [early, late] = this.stages(v), done = this.said.get(i + 1) ?? 0, turn = turnOf(next.type, next.exit);
      const end = i + 1 === r.steps.length - 1; // the destination speaks when it is reached, not as a turn
      if (end) { if (toNext <= early && done < 1) { if (toNext > 40) say.push(`in-${bucket(toNext)}-end`); this.said.set(i + 1, 1); } }
      else if (turn && toNext <= late && done < 2) {
        say.length = 0; say.push(`now-${turn}`); this.said.set(i + 1, 2);
        // two turns in quick succession are announced together
        const after = r.steps[i + 2], t2 = after && i + 2 < r.steps.length - 1 ? turnOf(after.type, after.exit) : null;
        if (t2 && next.length < late * 2.2) say.push(`then-${t2}`);
      } else if (turn && toNext <= early && toNext > late * 1.6 && done < 1) { say.push(`in-${bucket(toNext)}-${turn}`); this.said.set(i + 1, 1); }
    }
    if (arrived && !this.said.has(-1)) { say.length = 0; say.push("arrive"); this.said.set(-1, 1); }
    return { at: stray ? f.at : s.at, bearing: stray && f.heading !== null ? f.heading : s.bearing, along: this.along, left, timeLeft, step: i, next, toNext, then: r.steps[i + 2] ?? null, stray, off: this.strays >= 3, arrived, say };
  }
}
/** The places of `targets` (one per leg, the destination last) that still lie ahead. */
export function remaining(r: Pick<Route, "ends">, targets: Pt[], along: number): Pt[] {
  return targets.filter((_, i) => i === targets.length - 1 || (r.ends?.[i] ?? Infinity) > along + 30);
}
/** Off the line: ask for a new route once, say so when none comes, ask again later, and drop an answer that arrives
 *  after the old line was reached again. */
export class Detour<R> {
  state: "none" | "asking" | "failed" = "none"; private next = 0; private run = 0;
  constructor(private ask: () => Promise<R>, private take: (r: R) => void, private pause = 8000) {}
  async update(off: boolean, now: number): Promise<void> {
    if (!off) { if (this.state !== "none") this.run++; this.state = "none"; this.next = 0; return; }
    if (this.state === "asking" || now < this.next) return;
    const run = ++this.run; this.state = "asking"; this.next = now + this.pause;
    try { const r = await this.ask(); if (run === this.run) { this.state = "none"; this.next = 0; this.take(r); } }
    catch { if (run === this.run) this.state = "failed"; }
  }
}
/** Which arrow a Valhalla maneuver gets. */
export function arrow(t: number): string {
  if ([9, 18, 20, 23, 37].includes(t)) return t === 20 ? "exit-right" : "slight-right"; if ([10].includes(t)) return "right"; if (t === 11) return "sharp-right"; if (t === 12) return "uturn-right"; if (t === 13) return "uturn-left"; if (t === 14) return "sharp-left"; if (t === 15) return "left";
  if ([16, 19, 21, 24, 38].includes(t)) return t === 21 ? "exit-left" : "slight-left"; if (t === 26 || t === 27) return "round"; if (t >= 4 && t <= 6) return "flag"; if (t === 25) return "merge"; if (t === 28 || t === 29) return "ferry"; return "straight";
}
