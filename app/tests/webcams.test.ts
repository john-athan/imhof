import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { looks, near, page, rows, type Row } from "../shared/webcams";

test("the way a camera looks, from what people write", () => { expect(["150", "SE", "-90", "90-180", "300 - 60", "0 - 360", "315;45", "", "north"].map(looks)).toEqual([150, 135, 270, 135, 0, null, null, null, null]); });
test("only pages of the open web are linked, the page before the bare picture", () => {
  expect(page({ "contact:webcam": "https://a.eu/cam/1920.jpg", "contact:website": "https://a.eu/cam/" })).toBe("https://a.eu/cam/"); expect(page({ "contact:webcam": "https://a.eu/now.jpg" })).toBe("https://a.eu/now.jpg");
  for (const x of ["rtsp://a.eu/1", "javascript:alert(1)", "yes", "http://me:secret@a.eu/", "http://10.0.0.7/", "http://93.184.216.34/view", "http://a.eu:8080/", "https://a.eu/?user=x&pwd=y", "http://pioupiou.com/en/12"]) expect(page({ "contact:webcam": x }), x).toBeNull();
});
test("the nearest come first, the far ones not at all", () => {
  const all: Row[] = [[12.6828, 47.7327, 315, "", "https://terra-hd.com/rauschberg/"], [12.5606, 47.7626, 140, "Hochfelln", "https://www.terra-hd.de/hochfelln2/"], [11, 47, null, "Far", "https://b.eu/"]], l = near(all, [12.6866, 47.7352]);
  expect(l.map(c => c.host)).toEqual(["terra-hd.com", "terra-hd.de"]); expect(l[0].m).toBeLessThan(450); expect(near(all, [12.6866, 47.7352], 15, 1)).toHaveLength(1);
  expect(rows([{ lat: 1, lon: 2, tags: { "contact:webcam": "https://a.eu/", name: " A  b " } }, { tags: { "contact:webcam": "https://a.eu/" } }, { center: { lat: 1, lon: 1 }, tags: { "contact:webcam": "https://c.eu/", direction: "N" } }])).toEqual([[1, 1, 0, "", "https://c.eu/"], [2, 1, null, "A b", "https://a.eu/"]]);
});
test("the list that ships is clean", () => {
  const all: Row[] = JSON.parse(readFileSync(new URL("../vendor/webcams.json", import.meta.url).pathname, "utf8")); expect(all.length).toBeGreaterThan(5000);
  for (const r of all) if (page({ webcam: r[4] }) !== r[4] || Math.abs(r[0]) > 180 || Math.abs(r[1]) > 90) throw new Error(r.join());
});
