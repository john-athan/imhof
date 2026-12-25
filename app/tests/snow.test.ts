import { expect, test } from "bun:test";
import { classify, opaque, snowLine, Seen } from "../shared/snow";

// a slope from 500 to 2500 m, `at` says what is seen at each height
const slope = (at: (h: number, i: number) => Seen, n = 4000) => { const h = Float32Array.from({ length: n }, (_, i) => 500 + 2000 * i / n); return snowLine(h, Array.from(h, at)); };

test("the line parts bare ground from snow", () => {
  expect(slope(h => (h >= 1200 ? Seen.snow : Seen.bare))).toBe(1200);
});
test("it holds with every fifth pixel wrong and half of them under cloud", () => {
  const l = slope((h, i) => (i % 2 ? Seen.unknown : (h >= 1400) !== (i % 10 === 0) ? Seen.snow : Seen.bare))!;
  expect(Math.abs(l - 1400)).toBeLessThanOrEqual(50);
});
test("a wide bare valley floor does not push it up", () => {
  const h = [...Array(20000).fill(520), ...Array.from({ length: 2000 }, (_, i) => 500 + i)]; expect(snowLine(h, h.map(x => (x >= 1000 ? Seen.snow : Seen.bare)))).toBe(1000);
});
test("all white, none white, too little seen", () => {
  expect(slope(() => Seen.snow)).toBe(-Infinity); expect(slope(() => Seen.bare)).toBe(Infinity); expect(slope((_, i) => (i < 100 ? Seen.snow : Seen.unknown))).toBeNull();
});
test("flat country has snow or none, never a line", () => {
  const h = Array.from({ length: 1000 }, (_, i) => 30 + i % 60); expect(snowLine(h, h.map((_, i) => (i % 3 ? Seen.snow : Seen.bare)))).toBe(-Infinity); expect(snowLine(h, h.map((_, i) => (i % 3 ? Seen.bare : Seen.snow)))).toBe(Infinity);
});
test("NASA's colours: bare, thin snow, snow, cloud, water", () => {
  expect(classify(0, 255, 0)).toBe(Seen.bare); expect(classify(240, 240, 146)).toBe(Seen.bare); expect(classify(240, 240, 147)).toBe(Seen.snow); expect(classify(240, 210, 128)).toBe(Seen.snow); expect(classify(240, 133, 133)).toBe(Seen.snow); expect(classify(255, 0, 0)).toBe(Seen.snow);
  for (const c of [[0, 191, 255], [0, 0, 255], [35, 35, 117], [0, 0, 0], [255, 255, 255]]) expect(classify(c[0], c[1], c[2])).toBe(Seen.unknown);
});
test("the transparency chunk goes, everything else stays", () => {
  const chunk = (name: string, data: number[]) => [0, 0, 0, data.length, ...[...name].map(c => c.charCodeAt(0)), ...data, 9, 9, 9, 9], head = [137, 80, 78, 71, 13, 10, 26, 10];
  expect([...opaque(new Uint8Array([...head, ...chunk("PLTE", [0, 255, 0]), ...chunk("tRNS", [0]), ...chunk("IDAT", [1, 2]), ...chunk("IEND", [])]))]).toEqual([...head, ...chunk("PLTE", [0, 255, 0]), ...chunk("IDAT", [1, 2]), ...chunk("IEND", [])]);
});
