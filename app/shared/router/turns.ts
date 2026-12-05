// From the stretches of a found route to what the rest of the app speaks: a line, its steps, times and names. Step types
// are Valhalla's numbers, because the voice, the arrows and the server's routes use them already.
import { allowed, time, turn, type Travel } from "./cost";
import { classOf, LINK, ROUND, signalsOf, STEP_FERRY, TOLL, type Cell } from "./format";
import { bend, heading, metres, Router, type Found } from "./search";
import { lengths, type Pt } from "../geo";
import { t as say } from "../i18n";
import type { Route, Step } from "../routes";

type Piece = { cell: Cell; h: number; attr: number; pts: number[]; len: number; name: string; ref: string; dest: string; share: number };
const M = 1e6;

/** Direction over the last / first metres of a shape: the corner itself is often rounded off in the data. */
function dirIn(p: number[]): number { const n = p.length; let i = n - 4, d = 0; while (i > 0 && (d += metres(p[i], p[i + 1], p[i + 2], p[i + 3])) < 18) i -= 2; i = Math.max(0, i); return heading(p[i], p[i + 1], p[n - 2], p[n - 1]); }
function dirOut(p: number[]): number { let i = 2, d = metres(p[0], p[1], p[2], p[3]); while (i + 2 < p.length && d < 18) { i += 2; d += metres(p[i - 2], p[i - 1], p[i], p[i + 1]); } return heading(p[0], p[1], p[i], p[i + 1]); }
function cut(p: number[], from: number, to: number): number[] { // shares of the length, from < to
  let total = 0; for (let i = 2; i < p.length; i += 2) total += metres(p[i - 2], p[i - 1], p[i], p[i + 1]);
  const a = from * total, b = to * total, out: number[] = []; let run = 0;
  for (let i = 2; i < p.length; i += 2) {
    const L = metres(p[i - 2], p[i - 1], p[i], p[i + 1]), at = (m: number) => { const s = L ? (m - run) / L : 0; return [p[i - 2] + s * (p[i] - p[i - 2]), p[i - 1] + s * (p[i + 1] - p[i - 1])]; };
    if (run + L >= a && run <= b) { if (!out.length) out.push(...at(Math.max(a, run))); out.push(...at(Math.min(b, run + L))); } run += L;
  }
  return out.length >= 4 ? out : [p[0], p[1], p[0], p[1]];
}
const onto = (n: string) => (n ? say("onto", { x: n }) : "");
/** "toward X" for a destination sign, "onto X" for a street; the German says just the name after a ramp or exit. */
const via = (dest: string | undefined, to: string) => (dest ? `${say("toViaWord")} ${dest}` : [say("ontoWord"), to].filter(Boolean).join(" "));
function text(type: number, p: Piece, _tr: Travel, exit: number | undefined, deg: number): string {
  const n = p.name || p.ref, to = p.dest || n, d = p.dest ? say("toward", { x: p.dest }) : onto(n);
  switch (type) {
    case 1: { const dir = say("card." + (Math.round(((deg + 360) % 360) / 45) % 8)); return n ? say("t.headNamed", { dir, n }) : say("t.head", { dir }); }
    case 9: return say("t.slightRight", { d }); case 10: return say("t.right", { d }); case 11: return say("t.sharpRight", { d }); case 12: case 13: return say("t.uturn");
    case 14: return say("t.sharpLeft", { d }); case 15: return say("t.left", { d }); case 16: return say("t.slightLeft", { d });
    case 17: case 18: case 19: return to ? say("t.rampTo", { x: via(p.dest, to) }) : say("t.ramp"); case 20: case 21: return to ? say("t.exitTo", { x: via(p.dest, to) }) : say("t.exit");
    case 22: return say("t.straight", { d }); case 23: return say("t.keepRight", { d }); case 24: return say("t.keepLeft", { d }); case 25: return say("t.merge", { d: onto(n) });
    case 26: return exit ? say("t.round", { n: exit, d }) : say("t.roundIn"); case 28: return n ? say("t.ferryNamed", { n }) : say("t.ferry"); case 4: return say("t.arrive"); default: return n || say("t.continue");
  }
}

/** Legs of one trip (one per stop) become one route. */
export function assemble(r: Router, legs: Found[], t: Travel): Route {
  const line: Pt[] = [], steps: Step[] = [], about: { piece: Piece; a: number; b: number }[] = [], endAt: number[] = []; let total = 0, secs = 0, toll = false, ferry = false, motorway = false;
  const named = new Map<string, number>();
  legs.forEach((leg, li) => {
    const n = leg.halves.length, sh = leg.start, eh = leg.end, startG = sh.cell.e.hBase + sh.h, endG = eh.cell.e.hBase + eh.h;
    const ps: Piece[] = leg.halves.map((g, i) => {
      const cell = leg.cells[i], h = g - cell.e.hBase, all = r.shape(cell, h); let a = 0, b = 1;
      if (i === 0) a = g === startG ? sh.frac : 1 - sh.frac; if (i === n - 1) b = g === endG ? eh.frac : 1 - eh.frac;
      const pts = a > 0 || b < 1 ? cut(all, Math.min(a, b), Math.max(a, b)) : all, [name = "", ref = "", dest = ""] = r.region.name(r.nameIndex(cell, h)).split("\t");
      return { cell, h, attr: cell.attr[h], pts, len: cell.len[h] * .1 * Math.abs(b - a), name, ref, dest, share: Math.abs(b - a) };
    });
    const put = (p: number[]) => { for (let i = 0; i < p.length; i += 2) { const q: Pt = [p[i] / M, p[i + 1] / M], l = line[line.length - 1]; if (!l || Math.abs(l[0] - q[0]) + Math.abs(l[1] - q[1]) > 1e-7) line.push(q); } };
    const startLine = line.length ? line.length - 1 : 0; let acc = 0, accT = 0;
    const open = (type: number, p: Piece, deg: number, exit?: number, before = deg) => { const prev = steps[steps.length - 1]; if (prev && steps.length > first) { prev.length = acc; prev.time = accT; } acc = 0; accT = 0; about.push({ piece: p, a: before, b: deg }); steps.push({ type, text: text(type, p, t, exit, deg), at: Math.max(startLine, line.length - 1), length: 0, time: 0, streets: p.name || p.ref ? [p.name || p.ref] : undefined, exit, ramp: p.dest || undefined }); };
    const first = steps.length; put([ps[0].pts[0], ps[0].pts[1]]); open(1, ps[0], dirOut(ps[0].pts));
    let ring: { step: Step; exits: number } | null = null;
    ps.forEach((p, i) => {
      if (i > 0) {
        const q = ps[i - 1], a = dirIn(q.pts), b = dirOut(p.pts), deg = bend(a, b), v = q.cell.to[q.h], back = Router.vertex(q.cell, q.h);
        // what else one could do here, as a driver sees it
        let others = 0, big = 0, straighter = false, leftOf = false, rightOf = false, similar = false;
        r.spots(v, true, (c, k) => { for (let h = c.first[k]; h < c.first[k + 1]; h++) {
          if (c === p.cell && h === p.h) continue; const at = c.attr[h]; if (c.to[h] === back && c.len[h] === q.cell.len[q.h]) continue; if (!allowed(at, t)) continue;
          const deg2 = bend(a, dirOut(r.shape(c, h))); if (Math.abs(deg2) > 168) continue; others++;
          const minor = t === "auto" ? classOf(at) >= 8 && classOf(p.attr) < 8 : classOf(at) > 8 && classOf(p.attr) <= 8; if (!minor) big++;
          if (Math.abs(deg2) < Math.abs(deg) - 8) straighter = true; if (Math.abs(deg2) < 48 && !minor) { if (deg2 > deg) rightOf = true; else leftOf = true; if (Math.abs(classOf(at) - classOf(p.attr)) <= 2) similar = true; }
        } });
        secs += turn(deg, t, q.attr, p.attr, signalsOf(q.attr) > 0); accT += turn(deg, t, q.attr, p.attr, signalsOf(q.attr) > 0);
        const inRing = !!(q.attr & ROUND), nowRing = !!(p.attr & ROUND), mw = classOf(p.attr) === 0, wasMw = classOf(q.attr) === 0, link = !!(p.attr & LINK), wasLink = !!(q.attr & LINK);
        if (!inRing && nowRing && t !== "pedestrian") { open(26, p, b); ring = { step: steps[steps.length - 1], exits: 0 }; }
        else if (inRing && t !== "pedestrian") { // every road that leaves counts as an exit, taken or not
          if (nowRing) { if (others > 0) ring && ring.exits++; } else if (ring) { ring.exits++; ring.step.exit = ring.exits; ring.step.text = text(26, p, t, ring.exits, b); ring.step.streets = p.name || p.ref ? [p.name || p.ref] : undefined; ring.step.ramp = p.dest || undefined; ring = null; }
        }
        else if (classOf(p.attr) === STEP_FERRY && classOf(q.attr) !== STEP_FERRY) open(28, p, b);
        else if (t === "auto" && link && !wasLink && classOf(p.attr) <= 1 && others > 0) open(wasMw ? (deg < -4 || (leftOf === false && rightOf) ? 21 : 20) : Math.abs(deg) < 12 ? 17 : deg > 0 ? 18 : 19, p, b);
        else if (t === "auto" && mw && !link && (wasLink || !wasMw)) open(25, p, b);
        else {
          const d = Math.abs(deg), same = !!p.name && p.name === q.name || !!p.ref && p.ref === q.ref && !p.name === !q.name;
          let type = 0;
          if (d > 165) type = 13;
          else if (others === 0) type = 0; // a bend, not a turn
          else if (d >= 38) type = same && !straighter && big === 0 && d < 70 ? 0 : d < 55 ? (deg > 0 ? 9 : 16) : d < 130 ? (deg > 0 ? 10 : 15) : deg > 0 ? 11 : 14;
          else if (big > 0 && similar && (leftOf !== rightOf) && !(same && d < 14 && !straighter)) type = straighter || d >= 12 || !same ? (rightOf ? 24 : 23) : 0;
          else if (big > 0 && similar && leftOf && rightOf && !same) type = 22;
          else if (straighter && d >= 22 && big > 0) type = deg > 0 ? 9 : 16;
          // two corners a few metres apart are one turn (dual carriageways, staggered crossings)
          const last = steps[steps.length - 1];
          if (type >= 9 && type <= 16 && acc < 16 && steps.length > first + 1 && [9, 10, 15, 16].includes(last.type)) {
            const side = (x: number) => (x === 9 || x === 10 || x === 11 ? 1 : -1);
            if (side(last.type) !== side(type) && t === "auto") { last.type = 22; last.text = text(22, p, t, undefined, b); last.streets = p.name || p.ref ? [p.name || p.ref] : undefined; type = 0; }
          }
          if (type) open(type, p, b, undefined, a);
        }
      }
      const s = time(p.attr, p.cell.len[p.h], t) * p.share; secs += s; accT += s; acc += p.len; total += p.len; put(p.pts);
      if (p.attr & TOLL && t === "auto") toll = true; if (classOf(p.attr) === STEP_FERRY) ferry = true; if (classOf(p.attr) === 0) motorway = true;
      const nm = t === "auto" ? p.ref || p.name : p.name || p.ref; if (nm) named.set(nm, (named.get(nm) ?? 0) + p.len);
    });
    const lastStep = steps[steps.length - 1]; lastStep.length = acc; lastStep.time = accT;
    // on foot and by bicycle a path wriggles: corners a few steps apart are one turn, or none
    if (t !== "auto") for (let i = first + 1; i < steps.length - 1;) {
      const s = steps[i], n = steps[i + 1], turnish = (x: number) => x >= 9 && x <= 16 && x !== 12 && x !== 13 || x >= 22 && x <= 24;
      if (s.length >= (t === "pedestrian" ? 24 : 14) || !turnish(s.type) || !turnish(n.type)) { i++; continue; }
      const net = bend(about[i].a, about[i + 1].b), d = Math.abs(net), p = about[i + 1].piece, type = d < 32 ? 0 : d < 55 ? (net > 0 ? 9 : 16) : d < 130 ? (net > 0 ? 10 : 15) : net > 0 ? 11 : 14;
      n.at = s.at; n.length += s.length; n.time += s.time; about[i + 1].a = about[i].a; steps.splice(i, 1); about.splice(i, 1);
      if (type) { n.type = type; n.text = text(type, p, t, undefined, about[i].b); i = Math.max(first + 1, i - 1); }
      else if ((steps[i - 1].streets?.[0] ?? "") === (n.streets?.[0] ?? "")) { steps[i - 1].length += n.length; steps[i - 1].time += n.time; steps.splice(i, 1); about.splice(i, 1); }
      else { n.type = 8; n.text = n.streets?.[0] ? say("t.continueOn", { n: n.streets[0] }) : say("t.continueStraight"); }
    }
    about.push({ piece: ps[n - 1], a: 0, b: 0 }); steps.push({ type: 4, text: li < legs.length - 1 ? say("t.waypoint") : say("t.arrive"), at: line.length - 1, length: 0, time: 0 }); endAt.push(line.length - 1);
    if (li < legs.length - 1) acc = accT = 0;
  });
  if (line.length === 1) line.push([line[0][0] + 1e-6, line[0][1]]);
  const len = lengths(line);
  return { mode: t, time: secs, length: total, line, len, steps, ferry, toll, motorway, via: [...named].sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]).join(", "), ends: endAt.map(i => len[i]) };
}

