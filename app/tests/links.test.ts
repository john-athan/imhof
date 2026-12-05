import { expect, test } from "bun:test";
import { parseLink } from "../shared/links";
test("links from other apps", () => {
  expect(parseLink("geo:52.5,13.3?z=15")).toEqual({ at: [13.3, 52.5], zoom: 15 });
  expect(parseLink("geo:0,0?q=52.5,13.3(Treffpunkt)")).toEqual({ at: [13.3, 52.5], query: "Treffpunkt", zoom: undefined });
  expect(parseLink("geo:0,0?q=Platz%20der%20Republik%201")).toMatchObject({ query: "Platz der Republik 1" });
  expect(parseLink("google.navigation:q=52.5,13.3&mode=b")).toEqual({ toAt: [13.3, 52.5], mode: "bicycle" });
  expect(parseLink("https://www.google.com/maps/dir/?api=1&destination=Marienplatz&travelmode=walking")).toEqual({ to: "Marienplatz", mode: "pedestrian" });
  expect(parseLink("https://www.google.com/maps/place/Brandenburger+Tor/@52.5163,13.3777,17z/data=!3m1!4b1!4m5!3m4!1s0x0:0x0!8m2!3d52.5162746!4d13.3777041")).toEqual({ at: [13.3777041, 52.5162746], query: "Brandenburger Tor" });
  expect(parseLink("https://maps.apple.com/?ll=52.5,13.3&q=Caf%C3%A9")).toEqual({ at: [13.3, 52.5], query: "Café" });
  expect(parseLink("https://www.openstreetmap.org/#map=16/52.516/13.378")).toEqual({ at: [13.378, 52.516], zoom: 16 });
  expect(parseLink("https://maps.app.goo.gl/abc")).toBeNull();
});
test("links that are broken end as not understood", () => {
  expect(parseLink("geo:999,999")).toBeNull();
  expect(parseLink("geo:1.2.3,4")).toBeNull();
  expect(parseLink("geo:999,999?q=Cafe")).toEqual({ query: "Cafe", zoom: undefined });
  expect(parseLink("https://www.google.com/maps/place/%E0%A4%A/@52.5,13.3,17z")).toBeNull();
});
