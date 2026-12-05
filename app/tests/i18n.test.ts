import { afterEach, expect, test } from "bun:test";
import { detect, lang, nameKeys, setLang, t, T } from "../shared/i18n";
import { kindName, categoryName, CATEGORIES } from "../shared/names";
import { meters } from "../shared/format";
import { refusal } from "../shared/routes";
import { week } from "../shared/hours";

afterEach(() => setLang("en"));
const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();

test("the system language picks the table: German for German, English for the rest", () => {
  expect(detect("de-DE")).toBe("de"); expect(detect("de")).toBe("de"); expect(detect("en-US")).toBe("en"); expect(detect("fr")).toBe("en"); expect(detect("")).toBe("en"); expect(detect(undefined)).toBe("en");
});
test("both languages say everything, with the same blanks to fill", () => {
  for (const [k, [en, de]] of Object.entries(T)) { expect(en.length + de.length, k).toBeGreaterThan(0); expect(holes(en), k).toBe(holes(de)); }
  expect(t("no such key")).toBe("no such key");
});
test("a value is put in its blank", () => {
  expect(t("tilesOf", { done: 3, all: 9 })).toBe("3 of 9 tiles"); setLang("de"); expect(t("tilesOf", { done: 3, all: 9 })).toBe("3 von 9 Kacheln");
});
test("kinds of place, categories and units follow the language", () => {
  expect(kindName("cafe", "amenity")).toBe("Café"); expect(kindName("bakery")).toBe("Bakery"); expect(kindName(undefined, "shop")).toBe("Shop"); expect(categoryName("bahn")).toBe("Stops"); expect(meters(2345)).toBe("2.3 km");
  setLang("de"); expect(kindName("bakery")).toBe("Bäckerei"); expect(kindName(undefined, "shop")).toBe("Geschäft"); expect(categoryName("bahn")).toBe("Haltestellen"); expect(meters(2345)).toBe("2,3 km");
  for (const c of CATEGORIES) expect(T["cat." + c.id], c.id).toBeDefined();
});
test("map labels: English names for English, German for German", () => {
  expect(nameKeys()[0]).toBe("name:en"); expect(nameKeys().at(-1)).toBe("name"); setLang("de"); expect(nameKeys()[0]).toBe("name:de"); expect(lang()).toBe("de");
});
test("server messages and week days in German", () => {
  setLang("de"); expect(refusal({ error_code: 442 }, "auto")).toBe("Dorthin führt kein Weg."); expect(week("Mo-Fr 08:00-12:00", new Date("2026-11-24T10:00:00"))![0]).toMatchObject({ day: "Dienstag", today: true });
});
