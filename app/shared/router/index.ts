// The way in: points in, routes out.
import { assemble } from "./turns";
import { metres, Router, type Found } from "./search";
import { Region, type Source } from "./region";
import type { Travel, Wish } from "./cost";
import type { Pt } from "../geo";
import type { Route } from "../routes";
import { t as say } from "../i18n";
export { Region, Router, type Source, type Travel, type Wish };

const FAR = 250;
export class NoWay extends Error {}
/** Routes through the points, the best first; alternatives only between two points. */
export function routes(r: Router, points: Pt[], t: Travel, w: Wish = {}, toward?: number, alternatives = 2, far = FAR): Route[] {
  const M = 1e6, a = points.map((p, i) => r.anchor(Math.round(p[0] * M), Math.round(p[1] * M), t, i === 0 ? toward : undefined));
  // a place far from every road we know is most likely past the region's edge: better no route than one to elsewhere
  if (a.some(x => !x || x.off > far)) throw new NoWay(say("noRoadInRegion"));
  const legs: Found[] = [];
  for (let i = 1; i < a.length; i++) { const f = r.find(a[i - 1]!, a[i]!, t, w, i === 1 ? toward : undefined); if (!f) throw new NoWay(say("noWay")); legs.push(f); }
  const best = assemble(r, legs, t), out = [best];
  if (points.length === 2 && alternatives > 0 && metres(a[0]!.lon, a[0]!.lat, a[1]!.lon, a[1]!.lat) > 600) {
    const pen = new Map<number, number>(), used: Set<number>[] = [new Set(legs[0].halves)]; const mark = (f: Found) => f.halves.forEach((g, i) => { pen.set(g, (pen.get(g) ?? 1) * 1.45); const c = f.cells[i], tw = r.twin(c, g - c.e.hBase); if (tw) { const k = tw.cell.e.hBase + tw.h; pen.set(k, (pen.get(k) ?? 1) * 1.45); } });
    mark(legs[0]);
    for (let k = 0; k < alternatives + 1 && out.length <= alternatives; k++) {
      const f = r.find(a[0]!, a[1]!, t, w, toward, pen); if (!f) break; mark(f); const x = assemble(r, [f], t);
      const shared = (u: Set<number>) => { let s = 0, n = 0; f.halves.forEach((g, i) => { const L = f.cells[i].len[g - f.cells[i].e.hBase]; n += L; if (u.has(g)) s += L; }); return s / n; };
      if (x.time < best.time * 1.35 + 60 && used.every(u => shared(u) < .72)) { out.push(x); used.push(new Set(f.halves)); }
    }
  }
  r.region.trim(); return out;
}
