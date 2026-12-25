import { expect,test } from "bun:test";
import { anzeiger, routeOrigin } from "../shared/journey";
import { fromItinerary } from "../shared/routes";
import type { Route, Leg } from "../shared/routes";

const now = Date.parse("2026-07-14T08:03:00Z");
test("My location requires a recent real fix before sharing a route", () => {
  const at: [number, number] = [11.557,48.14];
  const fix = { at, time: now-8000 };
  expect(routeOrigin(fix, now)).toEqual(at);
  expect(routeOrigin(null, now)).toBeNull();
  for (const time of [now-31000,now-245000,now+60000,NaN]) {
    expect(routeOrigin({at,time},now)).toBeNull();
  }
});
const ride: Leg = {
  from:"Augsburg Hbf", to:"München Hbf (Gleis 5 & 6)", mode:"REGIONAL_RAIL",
  start:now + 360000, plannedStart:now + 120000, end:now + 3600000, plannedEnd:now + 3600000,
  live:true, cancelled:false, stops:[], distance:51000, shape:[[10.88,48.36],[11.56,48.14]],
};
const walk = {...ride, from:"Private door", to:"Another door", mode:"WALK"};
const transit = (...legs:Leg[]) => ({mode:"transit", legs, time:3900, start:now, end:now + 3900000} as Route);

test("only today's in-region transit stops and planned Berlin minute go to the board", () => {
  const h = anzeiger(transit(walk,ride,walk), now)!;
  const url = new URL(h.href);
  expect(url.origin).toBe("https://xn--3n8h.kaleve.dev");
  expect(url.hash).toBe("#verbindung");
  expect(Object.fromEntries(url.searchParams)).toEqual({von:ride.from, nach:ride.to, ab:"10:05"});
  expect(h.href).not.toContain("door");
  expect(anzeiger(transit(ride), now + 14*3600000)).toBeNull(); // midnight Berlin
  expect(anzeiger(transit(walk),now)).toBeNull();
  expect(anzeiger(transit({...ride,shape:[[4,60],[11.56,48.14]]}),now)).toBeNull();
  expect(anzeiger(transit({...ride,shape:[]}),now)).toBeNull();
  expect(anzeiger(transit({...ride,from:"q".repeat(81)}),now)).toBeNull();
  expect(anzeiger(transit({...ride,plannedStart:NaN}),now)).toBeNull();
  const winter = Date.parse("2026-12-24T23:15:00Z");
  const board = anzeiger(transit({...ride,plannedStart:winter}),winter-300000);
  expect(board?.at).toEqual("00:15");
});

import { parseLink } from "../shared/links";
import { leaveFor } from "../shared/journey";

test("calendar links have a separate confirmation path even for coordinates", () => {
  const link = "geo:0,0?q=M%C3%BCnchen%20%26%20Hbf&arrival=";
  expect(parseLink(link+now)).toEqual({ appointment:{ address:"München & Hbf", arrival:now } });
  expect(parseLink("geo:0,0?q=48.2%2C11.3&arrival="+now)).toEqual({appointment:{address:"48.2,11.3",arrival:now}});
  for (const bad of [link+"-1",link+"today",link+now+"&arrival="+now,"geo:0,0?arrival="+now,
    "geo:0,0?q=Example%00Title&arrival="+now,"geo:0,0?q="+"A".repeat(513)+"&arrival="+now]) {
    expect(parseLink(bad)).toBeNull();
  }
  expect(parseLink("geo:0,0?q=45.431,12.328%28Monet%29")).toMatchObject({at:[12.328,45.431],query:"Monet"});
});

test("advice uses the selected route including walks, refuses cancelled or late trips and rounds leave time down", () => {
  const target = now + 4300000;
  expect(leaveFor(transit(walk,ride),target,now-30000)).toEqual({kind:"leave", at:now});
  expect(leaveFor(transit(ride),target,now+1)).toEqual({kind:"passed"});
  expect(leaveFor(transit(ride),now+3400000,now)).toEqual({kind:"late"});
  expect(leaveFor(transit({...ride,cancelled:true}),target,now)).toEqual({kind:"cancelled"});
  expect(leaveFor({...transit(ride), end:undefined},target,now)).toBeNull();
  expect(leaveFor({mode:"auto",time:367.2} as Route,now+600000,now)).toEqual({kind:"leave",at:now+180000});
  expect(leaveFor({mode:"bicycle",time:800} as Route,now+600000,now)).toEqual({kind:"late"});
  expect(leaveFor({mode:"pedestrian",time:NaN} as Route,target,now)).toBeNull();
  expect(anzeiger(transit({...ride,mode:"BIKE_RENTAL"}),now)).toBeNull();
});

import { firstChoice } from "../shared/journey";

test("prefer the last still reachable departure meeting the appointment", () => {
  const options = [transit({...ride,cancelled:true}),transit(ride),
    {...transit(ride),start:now+60000}, {...transit(ride),start:now+100000, end:now+8000000}];
  expect(firstChoice(options,now+4300000,now)).toBe(2);
  expect(firstChoice(options,null,now)).toBe(0);
  expect(firstChoice(options,now+1000,now)).toBe(0);
});

test("a skipped boarding or destination stop invalidates departure advice even on a running train", () => {
  const startTime = new Date(now + 600000).toISOString(), endTime = new Date(now + 2400000).toISOString();
  const from = { name: ride.from, lat:48.36, lon:10.88 }, to = { name: ride.to, lat:48.14, lon:11.56 };
  const service = (details:object) => fromItinerary({startTime, endTime, duration:1800, transfers:0,
    legs:[{mode:"REGIONAL_RAIL", startTime, endTime, from, to, ...details}]});
  const board = service({from:{...from,cancelled:true}});
  const alight = service({to:{...to,cancelled:true}});
  const passing = service({intermediateStops:[{name:"Other",cancelled:true}]});
  const appointment = now + 3000000;
  expect(leaveFor(board, appointment, now)).toEqual({kind:"cancelled"});
  expect(leaveFor(alight, appointment, now)).toEqual({kind:"cancelled"});
  expect(leaveFor(passing, appointment, now)).toEqual({kind:"leave",at:now+600000});
  expect(firstChoice([board,alight,passing], appointment, now)).toBe(2);
});
