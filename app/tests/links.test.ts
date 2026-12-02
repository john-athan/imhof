import { expect, test } from "bun:test";
import { parseLink } from "../shared/links";
test("links from other apps", () => {
  expect(parseLink("geo:48.1,11.5?z=15")).toEqual({ at: [11.5, 48.1], zoom: 15 });
  expect(parseLink("geo:0,0?q=48.1,11.5(Treffpunkt)")).toEqual({ at: [11.5, 48.1], query: "Treffpunkt", zoom: undefined });
  expect(parseLink("geo:0,0?q=Leopoldstra%C3%9Fe%2012")).toMatchObject({ query: "Leopoldstraße 12" });
  expect(parseLink("google.navigation:q=48.1,11.5&mode=b")).toEqual({ toAt: [11.5, 48.1], mode: "bicycle" });
  expect(parseLink("https://www.google.com/maps/dir/?api=1&destination=Marienplatz&travelmode=walking")).toEqual({ to: "Marienplatz", mode: "pedestrian" });
  expect(parseLink("https://www.google.com/maps/place/Frauenkirche/@48.1386,11.5736,17z/data=!3m1!4b1!4m5!3m4!1s0x0:0x0!8m2!3d48.1386281!4d11.5736154")).toEqual({ at: [11.5736154, 48.1386281], query: "Frauenkirche" });
  expect(parseLink("https://maps.apple.com/?ll=48.1,11.5&q=Caf%C3%A9")).toEqual({ at: [11.5, 48.1], query: "Café" });
  expect(parseLink("https://www.openstreetmap.org/#map=16/48.137/11.575")).toEqual({ at: [11.575, 48.137], zoom: 16 });
  expect(parseLink("https://maps.app.goo.gl/abc")).toBeNull();
});
test("links that are broken end as not understood", () => {
  expect(parseLink("geo:999,999")).toBeNull();
  expect(parseLink("geo:1.2.3,4")).toBeNull();
  expect(parseLink("geo:999,999?q=Cafe")).toEqual({ query: "Cafe", zoom: undefined });
  expect(parseLink("https://www.google.com/maps/place/%E0%A4%A/@48.1,11.5,17z")).toBeNull();
});
