import { expect,test } from "bun:test";
import { isNamedPin, namedPin, readPlaces, writePlaces, previewPlaces, readPlaceFile } from "../shared/bookmarks";
import { atPoint, type Place } from "../shared/places";

const bridge: Place = { id:"W472", osm:"W472", name:"Ponte dell'Accademia", kind:"Bridge", address:"Venezia", at:[12.328,45.431], key:"man_made", value:"bridge", box:[12.327,45.430,12.329,45.432] };

test("saved photo pins and imported coordinates keep the online details opt-in across export and restore", () => {
  const monet = namedPin(atPoint([12.325931,45.438264]),"Monet");
  const {places} = readPlaceFile('Title,URL\nLago,"https://www.google.com/maps/?q=45.4,12.3"');
  expect(readPlaces(writePlaces([monet,...places,bridge])).map(isNamedPin)).toEqual([true,true,false]);
});

test("a Takeout file keeps named points and separates a missing position from a real zero-coordinate pin", () => {
  const file = JSON.stringify({type:"FeatureCollection", features:[
    {type:"Feature", properties:{Title:"Murano",Location:{Address:"Venezia"},"Google Maps URL":"https://maps.google.com/?cid=1"},
      geometry:{type:"Point",coordinates:[12.35,45.45]}},
    {type:"Feature", properties:{location:{name:"Isola",address:"Venezia"},google_maps_url:"https://maps.google.com/?cid=42"},
      geometry:{type:"Point",coordinates:[0,0]}},
    {type:"Feature", properties:{Title:"Unbekannt","Google Maps URL":"https://maps.google.com/?cid=2"}, geometry:null},
    {type:"Feature", properties:{name:"Offshore"},geometry:{type:"Point",coordinates:[0,0]}},
  ]});
  const {places, pending} = readPlaceFile(file);
  expect(places.map(p=>[p.name,p.address])).toEqual([["Murano","Venezia"],["Offshore","0.00000, 0.00000"]]);
  expect(pending).toEqual([{row:2,name:"Isola"},{row:3,name:"Unbekannt"}]);
  expect(() => readPlaces(file)).toThrow();
  expect(readPlaces(writePlaces(places))).toEqual(places);
  expect(JSON.stringify({places,pending})).not.toContain("maps.google");
});

test("saved CSV uses embedded points only and never mistakes a map centre, a note or an unrelated site for a location", () => {
  const file = '\uFEFF"Sommer, Reise"\r\n\r\nTitle,Note,URL,Tags,Comment\r\n' +
    '"Caffè ""Roma"", Venezia","private,\r\ntext","https://www.google.com/maps/place/Roma/@40,11,12z/data=!3d45.4!4d12.3",tag,private\r\n' +
    'Bahnhof,private,"https://maps.google.de/?q=48.14%2C11.56",,\r\n' +
    '"Zu prüfen","private","https://www.google.com/maps/place/Wo/@40,11,12z",,\r\n' +
    'Nur Name,,"https://maps.google.com/?cid=1",,\r\n' +
    'Buch,,"https://other.invalid/?q=12,34",,\r\n';
  const result = readPlaceFile(file);
  expect(result.places.map(p=>[p.name,p.at])).toEqual([['Caffè "Roma", Venezia',[12.3,45.4]],["Bahnhof",[11.56,48.14]]]);
  expect(result.pending).toEqual([{row:3,name:"Zu prüfen"},{row:4,name:"Nur Name"},{row:5,name:"Buch"}]);
  expect(JSON.stringify(result)).not.toMatch(/private|tag|https/);
  expect(readPlaces(writePlaces(result.places))).toEqual(result.places);
  const german = 'Titel;Notiz;URL\nNeuer Ort;;https://www.google.de/maps/search/?api=1&query=48.1%2C11.2';
  expect(readPlaceFile(german).places[0].at).toEqual([11.2,48.1]);
  for (const bad of [file+'Title,"no end,https://example.org,,', 'Title,Title,URL\nA,B,X', 'Name,Address\nB,C',
    'Title,URL\nA', 'Title,URL\n"x"junk,foo', "Title,URL\n" + "A,x\n".repeat(5001)]) {
    expect(() => readPlaceFile(bad)).toThrow();
  }
});

test("starred places return from portable longitude-first GeoJSON with no extras", () => {
  const pin = atPoint([12.34,45.43]);
  const raw = writePlaces([{...bridge, private:"unrelated"} as Place, pin]);
  expect(raw).not.toContain("unrelated");
  const file = JSON.parse(raw);
  expect(file.type).toBe("FeatureCollection");
  expect(file.features[0].geometry).toEqual({type:"Point",coordinates:bridge.at});
  expect(file.features[0].properties.name).toBe(bridge.name);
  expect(readPlaces(raw)).toEqual([bridge,pin]);
  const preview = previewPlaces([pin], readPlaces(raw));
  expect(preview.add).toEqual([bridge]);
  expect(preview.duplicates).toBe(1);
  expect(previewPlaces([bridge,pin], readPlaces(raw)).add).toEqual([]);
});

test("plain point collections use useful names and ignore URLs and arbitrary keys", () => {
  const geo = (properties:unknown) => ({type:"Feature",geometry:{type:"Point",coordinates:[11,48]},properties});
  const raw = JSON.stringify({type:"FeatureCollection",features:[
    geo({Title:"München",Location:{Address:"Marienplatz"},url:"https://invalid.example"}),
    geo({name:"München"}),geo({title:"Glockenspiel"})
  ]});
  const places = readPlaces(raw);
  expect(places[0].name).toBe("München");
  expect(places[0].address).toBe("Marienplatz");
  expect(places[0]).not.toHaveProperty("url");
  expect(previewPlaces([],places).add.map(p => p.name)).toEqual(["München","Glockenspiel"]);
  expect(previewPlaces([places[0]], readPlaces(writePlaces(places))).add.map(p=>p.name)).toEqual(["Glockenspiel"]);
});

test("reject the entire malformed file before touching stored rows", () => {
  const raw = writePlaces([bridge, atPoint([1,1])]);
  for (const bad of [raw+"!",raw.replace("FeatureCollection","Other"),raw.replace("Point","Polygon"),
    raw.replace("[1,1]","[90,200]"),raw.replace("[1,1]",'["12",12]'),raw.replace("W472","__proto__"),
    raw.replace('"osm":"W472"', '"osm":"../other"'),raw.replace('"name":"Ponte', '"name":"\\u0000Ponte'),
    raw.replace('"kind":"Bridge"', '"kind":{"text":"Bridge"}'),raw.replace('"box":[12.327','"box":[200'),
    " ".repeat(2*1024*1024)+raw]) {
    expect(() => readPlaces(bad)).toThrow();
  }
});
