// Marching squares over a (N+1) x (N+1) grid and a minimal vector tile writer. No DOM: tests run it directly.
export type Contour = { e: number; line: number[] }; // x, y pairs in grid units

/** Every multiple of `step`, or only the height `only`. */
export function contours(h: Float32Array, N: number, step: number, only?: number): Contour[] {
  const W = N + 1, out: Contour[] = []; let lo = Infinity, hi = -Infinity;
  for (const v of h) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let e = only ?? Math.ceil(lo / step) * step; e <= hi; e += only === undefined ? step : Infinity) {
    if (e <= 0) continue;
    const ends = new Map<number, number[]>(), lines: number[][] = [];
    const key = (x: number, y: number) => Math.round(x * 4096) * 1048576 + Math.round(y * 4096);
    const seg = (x1: number, y1: number, x2: number, y2: number) => {
      const a = key(x1, y1), b = key(x2, y2); if (a === b) return;
      const A = ends.get(a), B = ends.get(b);
      const isEnd = (l: number[], k: number) => key(l[l.length - 2], l[l.length - 1]) === k;
      const flip = (l: number[]) => { for (let i = 0, j = l.length - 2; i < j; i += 2, j -= 2) { [l[i], l[j]] = [l[j], l[i]]; [l[i + 1], l[j + 1]] = [l[j + 1], l[i + 1]]; } };
      if (A && B && A !== B) {
        if (!isEnd(A, a)) flip(A); if (isEnd(B, b)) flip(B);
        ends.delete(a); ends.delete(b); const tail = key(B[B.length - 2], B[B.length - 1]);
        for (const v of B) A.push(v); B.length = 0; ends.set(tail, A);
      } else if (A && A === B) { if (!isEnd(A, a)) flip(A); A.push(x2, y2); ends.delete(a); ends.delete(b); }
      else if (A) { if (!isEnd(A, a)) flip(A); A.push(x2, y2); ends.delete(a); ends.set(b, A); }
      else if (B) { if (!isEnd(B, b)) flip(B); B.push(x1, y1); ends.delete(b); ends.set(a, B); }
      else { const l = [x1, y1, x2, y2]; lines.push(l); ends.set(a, l); ends.set(b, l); }
    };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = h[j * W + i] - e, b = h[j * W + i + 1] - e, c = h[(j + 1) * W + i + 1] - e, d = h[(j + 1) * W + i] - e;
      const k = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0);
      if (k === 0 || k === 15) continue;
      const t = (p: number, q: number) => p / (p - q);
      const T: [number, number] = [i + t(a, b), j], R: [number, number] = [i + 1, j + t(b, c)], B: [number, number] = [i + t(d, c), j + 1], Lf: [number, number] = [i, j + t(a, d)];
      const s = (p: [number, number], q: [number, number]) => seg(p[0], p[1], q[0], q[1]);
      switch (k) {
        case 1: case 14: s(Lf, B); break; case 2: case 13: s(B, R); break; case 3: case 12: s(Lf, R); break; case 4: case 11: s(T, R); break;
        case 6: case 9: s(T, B); break; case 7: case 8: s(Lf, T); break;
        case 5: s(Lf, T); s(B, R); break; case 10: s(T, R); s(Lf, B); break;
      }
    }
    for (const l of lines) if (l.length >= 6) out.push({ e, line: l });
  }
  return out;
}

class W { b: number[] = []; varint(v: number) { while (v > 127) { this.b.push((v & 127) | 128); v = Math.floor(v / 128); } this.b.push(v); } tag(f: number, w: number) { this.varint(f * 8 + w); } bytes(f: number, d: ArrayLike<number>) { this.tag(f, 2); this.varint(d.length); for (let i = 0; i < d.length; i++) this.b.push(d[i]); } num(f: number, v: number) { this.tag(f, 0); this.varint(v); } }
const zig = (n: number) => (n < 0 ? -n * 2 - 1 : n * 2);
const utf = (s: string) => new TextEncoder().encode(s);

/** One layer "c" with two numbers per line: e, the elevation, and i, 1 for an index contour. */
export function encodeTile(cs: Contour[], N: number, index: number): Uint8Array {
  const layer = new W(), values = new Map<number, number>(), k = 4096 / N;
  const val = (v: number) => { if (!values.has(v)) values.set(v, values.size); return values.get(v)!; };
  layer.bytes(1, utf("c"));
  for (const { e, line } of cs) {
    const geo: number[] = []; let px = 0, py = 0, n = 0; const pts: number[] = [];
    for (let i = 0; i < line.length; i += 2) { const x = Math.round(line[i] * k), y = Math.round(line[i + 1] * k); if (i && x === px && y === py) continue; pts.push(zig(x - px), zig(y - py)); px = x; py = y; n++; }
    if (n < 2) continue;
    geo.push(9, pts[0], pts[1], (n - 1) * 8 + 2, ...pts.slice(2));
    const g = new W(); geo.forEach(v => g.varint(v));
    const t = new W(); [0, val(e), 1, val(e % index === 0 ? 1 : 0)].forEach(v => t.varint(v));
    const f = new W(); f.bytes(2, t.b); f.num(3, 2); f.bytes(4, g.b); layer.bytes(2, f.b);
  }
  layer.bytes(3, utf("e")); layer.bytes(3, utf("i"));
  for (const v of values.keys()) { const w = new W(); w.num(5, v); layer.bytes(4, w.b); }
  layer.num(5, 4096); layer.num(15, 2);
  const tile = new W(); tile.bytes(3, layer.b);
  return new Uint8Array(tile.b);
}
