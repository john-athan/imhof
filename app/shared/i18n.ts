// The words of the app, in English and German. English is the default; German is used when the system language is German
// (the WebView hands it over as navigator.language). Every entry is [English, German]; {name} marks a value filled in by t().
// A test checks that both languages use the same placeholders. No library: this is all there is.
export type Lang = "en" | "de";
let current: Lang = "en";
export const detect = (tag?: string): Lang => (/^de\b/i.test(tag ?? "") ? "de" : "en");
export const setLang = (l: Lang) => { current = l; };
setLang(detect(typeof navigator === "undefined" ? "" : navigator.language));
export const lang = (): Lang => current;
/** BCP 47 tag for Intl and for the services that take a language. */
/** Map label fields in order of preference: German for German, the English name (then the Latin one, then the local one) for English. */
export const nameKeys = (): string[] => (current === "de" ? ["name:de", "name_de", "name:latin", "name"] : ["name:en", "name_en", "name:latin", "name"]);
export const locale = (): string => (current === "de" ? "de-DE" : "en-GB");

export const T: Record<string, [string, string]> = {
  // common
  cancel: ["Cancel", "Abbrechen"], delete: ["Delete", "Löschen"], deleteSure: ["Really delete", "Wirklich löschen"], close: ["Close", "Schließen"], back: ["Back", "Zurück"], clear: ["Clear", "Löschen"],
  more: ["More", "Mehr"], done: ["Done", "Fertig"], end: ["End", "Beenden"], now: ["Now", "Jetzt"], unit_min: ["min", "min"], tryAgain: ["Try again", "Noch einmal"],
  // categories
  "cat.essen": ["Food", "Essen"], "cat.cafe": ["Café", "Café"], "cat.super": ["Supermarket", "Supermarkt"], "cat.bar": ["Bars", "Bars"], "cat.apo": ["Pharmacy", "Apotheke"], "cat.geld": ["Money", "Geld"], "cat.tank": ["Fuel", "Tanken"], "cat.laden": ["Charging", "Ladesäulen"], "cat.park": ["Parking", "Parken"], "cat.bahn": ["Stops", "Haltestellen"], "cat.hotel": ["Hotels", "Hotels"], "cat.sehen": ["Sights", "Sehenswertes"], "cat.huette": ["Huts", "Hütten"], "cat.wc": ["Toilets", "Toiletten"],
  // kinds of place that are not an OSM value
  "kind.shop": ["Shop", "Geschäft"], "kind.highway": ["Street", "Straße"], "kind.office": ["Office", "Büro"], "kind.building": ["Building", "Gebäude"], "kind.tourism": ["Sight", "Sehenswertes"], "kind.place": ["Place", "Ort"], "kind.address": ["Address", "Adresse"], "kind.saddle": ["Saddle", "Sattel"], "kind.peak": ["Peak", "Gipfel"], "kind.water": ["Water", "Gewässer"], "kind.shared": ["Shared place", "Geteilter Ort"],
  // home and search
  me: ["My location", "Mein Standort"], meAcc: ["accurate to {m}", "auf {m} genau"], meWait: ["locating", "wird gesucht"], "quick.home": ["Home", "Zuhause"], "quick.work": ["Work", "Arbeit"], "quick.parked": ["Parked", "Geparkt"],
  recent: ["Recent", "Zuletzt"], homeHint: ["Tap a place on the map or press and hold a spot.", "Tippe auf einen Ort in der Karte oder halte den Finger auf eine Stelle."],
  offlineMaps: ["Offline maps", "Offline-Karten"], dataFrom: ["Where the data comes from", "Woher die Daten kommen"],
  where: ["Where to?", "Wohin?"], placeOrAddress: ["Place or address", "Ort oder Adresse"], search: ["Search", "Suche"], searching: ["Searching", "Sucht"], savedPlaces: ["Saved places", "Gemerkte Orte"],
  searchHere: ["Search here", "Hier suchen"], nothingFound: ["Nothing found for \"{q}\".", "Nichts gefunden zu \"{q}\"."], nothingFoundToast: ["Nothing found for \"{q}\"", "Nichts gefunden zu \"{q}\""],
  searchDown: ["Search is not answering right now.", "Die Suche antwortet gerade nicht."], searchOffline: ["Without a connection, search only finds places you saved or opened recently.", "Ohne Netz findet die Suche nur Orte, die du gemerkt oder zuletzt geöffnet hast."],
  nothingNear: ["There is nothing of that kind nearby.", "Hier in der Nähe gibt es nichts davon."],
  noLinkUnderstood: ["Imhof does not understand this link", "Diesen Link versteht Imhof nicht"], locationDenied: ["Location access is not allowed for Imhof", "Der Standort ist für Imhof nicht freigegeben"],
  noStart: ["Without a location there is no start. Enter a starting point.", "Ohne Standort fehlt der Start. Gib einen Startpunkt ein."],
  // app shell
  offline: ["Offline", "Kein Netz"], layers: ["Layers", "Ansicht"], tilt: ["Tilt", "Neigen"], north: ["Face north", "Nach Norden"], shrink: ["Shrink", "Verkleinern"], grow: ["Expand", "Vergrößern"], away: ["{d} away", "{d} entfernt"],
  "title.route": ["Route", "Route"], "title.steps": ["Directions", "Wegbeschreibung"], "title.layers": ["Layers", "Ansicht"], "title.saved": ["Saved", "Gemerkt"], "title.areas": ["Offline maps", "Offline-Karten"],
  savedNone: ["Nothing saved yet. Open a place and tap the star.", "Noch nichts gemerkt. Öffne einen Ort und tippe auf den Stern."],
  aboutNote: ["Imhof has no server of its own and no accounts. What you search for goes straight to the open services listed here. The start and destination of a route also go to the routing server while there is a connection. Saved places stay on this device.", "Imhof hat keinen eigenen Server und keine Konten. Was du suchst, geht direkt an die offenen Dienste hier. Auch Start und Ziel einer Route gehen an den Routenserver, solange Netz da ist. Gemerktes bleibt auf diesem Gerät."],
  // credits
  "credit.map": ["Map", "Karte"], "credit.terrain": ["Terrain", "Gelände"], "credit.aerialBayern": ["Aerial imagery, Bavaria", "Luftbild Bayern"], "credit.satellite": ["Satellite", "Satellit"], "credit.weather": ["Weather", "Wetter"], "who.weather": ["Open-Meteo.com, CC BY 4.0", "Open-Meteo.com, CC BY 4.0"], "credit.snow": ["Snow line", "Schneegrenze"], "who.snow": ["NASA GIBS, VIIRS snow cover", "NASA GIBS, VIIRS-Schneebedeckung"], "credit.search": ["Search", "Suche"], "credit.routes": ["Routes", "Routen"], "credit.transit": ["Public transport", "Bus und Bahn"], "credit.media": ["Pictures and texts", "Bilder und Texte"], "credit.voice": ["Voice", "Stimme"], "credit.fonts": ["Fonts", "Schriften"], "credit.icons": ["Icons", "Symbole"], "credit.source": ["Source code", "Quellcode"],
  "who.map": ["OpenStreetMap contributors, OpenMapTiles, OpenFreeMap", "OpenStreetMap-Mitwirkende, OpenMapTiles, OpenFreeMap"], "who.terrain": ["Mapterhorn and the surveying agencies", "Mapterhorn und die Vermessungsämter"], "who.aerialBayern": ["Bavarian Surveying Administration, CC BY 4.0", "Bayerische Vermessungsverwaltung, CC BY 4.0"],
  "who.satellite": ["Sentinel-2 cloudless 2017 by EOX, modified Copernicus Sentinel data, CC BY 4.0", "Sentinel-2 cloudless 2017 von EOX, veränderte Copernicus-Sentinel-Daten, CC BY 4.0"], "who.search": ["Photon (komoot) and Nominatim", "Photon (komoot) und Nominatim"], "who.routes": ["Valhalla on the server of FOSSGIS e. V., an own router without a connection", "Valhalla auf dem Server des FOSSGIS e. V., ohne Netz eigener Router"],
  "who.transit": ["Transitous", "Transitous"], "who.media": ["Wikimedia Commons and Wikipedia", "Wikimedia Commons und Wikipedia"], "who.voice": ["Kokoro-82M (af_heart), Apache 2.0, recorded ahead of time", "Kokoro-82M (af_heart), Apache 2.0, vorab aufgenommen"],
  "who.fonts": ["Barlow and Source Serif 4, OFL", "Barlow und Source Serif 4, OFL"], "who.icons": ["Maki by Mapbox, CC0", "Maki von Mapbox, CC0"], "who.source": ["MIT licence, github.com/john-athan/imhof", "MIT-Lizenz, github.com/john-athan/imhof"],
  // layers
  "base.karte": ["Map", "Karte"], "base.gelaende": ["Terrain", "Gelände"], "base.luftbild": ["Aerial", "Luftbild"], light: ["Light", "Licht"], timeOfDay: ["Auto", "Uhrzeit"],
  "light.morgen": ["Morning", "Morgen"], "light.mittag": ["Noon", "Mittag"], "light.abend": ["Evening", "Abend"], "light.nacht": ["Night", "Nacht"],
  belowHorizon: ["below the horizon", "unter dem Horizont"], sunHigh: ["{n}° high", "{n}° hoch"], sunAt: ["Sun at {t}", "Sonne um {t}"], sunLabel: ["Time of day for the sun's position", "Uhrzeit für Sonnenstand"], backToNow: ["Back to now", "Zurück zu jetzt"],
  weather: ["Live weather", "Wetter jetzt"], weatherHint: ["Rain, snow, clouds and wind in the tilted view", "Regen, Schnee, Wolken und Wind in der geneigten Ansicht"], weatherNone: ["No answer yet", "Noch keine Antwort"], windAt: ["wind {n} km/h", "Wind {n} km/h"], snowsAbove: ["snow falls above {h}", "Schneefall ab {h}"],
  "sky.clear": ["Clear", "Klar"], "sky.fair": ["Fair", "Heiter"], "sky.cloudy": ["Cloudy", "Bewölkt"], "sky.fog": ["Fog", "Nebel"], "sky.drizzle": ["Drizzle", "Niesel"], "sky.rain": ["Rain", "Regen"], "sky.snow": ["Snow", "Schnee"], "sky.storm": ["Thunderstorm", "Gewitter"],
  snow: ["Snow line", "Schneegrenze"], snowHint: ["Where snow lies, seen by satellite", "Wo Schnee liegt, vom Satelliten gesehen"], snowOff: ["off", "aus"], snowLooking: ["Looking for snow", "Schnee wird gesucht"], snowCloudy: ["Not seen: too cloudy, or no connection", "Nicht zu sehen: zu viele Wolken oder keine Verbindung"], snowCloser: ["Zoom in to see it", "Zum Anzeigen näher heran"],
  snowAbout: ["About {h}, {when}", "Etwa {h}, {when}"], snowAll: ["Snow down to the valley, {when}", "Schnee bis ins Tal, {when}"], snowNone: ["No snow here, {when}", "Hier kein Schnee, {when}"], snowValley: ["to the valley", "bis ins Tal"], snowNoneShort: ["no snow", "kein Schnee"], seenToday: ["seen today", "heute gesehen"], seenYesterday: ["seen yesterday", "gestern gesehen"], seenDays: ["seen {n} days ago", "vor {n} Tagen gesehen"],
  relief3d: ["Terrain in 3D", "Gelände in 3D"], relief3dHint: ["Mountains rise when the map is tilted", "Berge stehen auf, wenn die Karte geneigt ist"], rails: ["Rail lines", "Bahnlinien"], railsHint: ["Highlight tracks, tunnels too", "Schienen hervorheben, auch im Tunnel"],
  // offline areas
  areasHint: ["Move the map to the area you need. Map and terrain are saved. Search still needs a connection.", "Schieb die Karte auf das Gebiet, das du brauchst. Gespeichert werden Karte und Gelände. Die Suche braucht weiterhin Netz."],
  tilesOf: ["{done} of {all} tiles", "{done} von {all} Kacheln"], zoomCloser: ["Zoom in closer", "Zoom näher heran"], saveArea: ["Save this view", "Diesen Ausschnitt speichern"], areaSize: ["{count} tiles, about {mb} MB", "{count} Kacheln, etwa {mb} MB"], areaSaved: ["{name} is saved", "{name} ist gespeichert"],
  deleteRegion: ["Delete region", "Region löschen"], routesOffline: ["Routes without a connection", "Routen ohne Netz"], mbOf: ["{done} of {all}", "{done} von {all}"], builtOn: ["built {d}", "Stand {d}"], newerFile: ["Choose a newer file", "Neuere Datei wählen"], chooseFile: ["Choose file", "Datei wählen"],
  regionNone: ["With a route file (.imr) Imhof calculates routes itself when there is no connection.", "Mit einer Routendatei (.imr) rechnet Imhof Routen selbst, wenn kein Netz da ist."], routesNowOffline: ["Routes now work without a connection too", "Routen gehen jetzt auch ohne Netz"],
  useServer: ["Use route server", "Routenserver nutzen"], useServerHint: ["FOSSGIS calculates the route while there is a connection", "FOSSGIS berechnet die Route, solange Netz da ist"], areaTooBig: ["The area is too big. Zoom in closer.", "Das Gebiet ist zu groß. Zoom näher heran."],
  notRouteFile: ["This is not a route file.", "Das ist keine Routendatei."], storageFull: ["There is not enough storage.", "Der Speicher reicht nicht."],
  // guide
  arrived: ["Arrived", "Angekommen"], newRoute: ["New route", "Neue Route"], leftRoute: ["You left the route.", "Du hast die Strecke verlassen."], noNewRoute: ["No new route", "Keine neue Route"], driveBack: ["Return to the line, Imhof keeps asking.", "Fahr zurück zur Linie, Imhof fragt weiter nach."],
  exitN: ["Exit {n}", "{n}. Ausfahrt"], then: ["then", "dann"], findingPosition: ["Finding position", "Suche Position"], fewSeconds: ["This only takes a few seconds outdoors.", "Das dauert draußen nur wenige Sekunden."],
  soundOn: ["Sound on", "Ton an"], soundOff: ["Sound off", "Ton aus"], wholeRoute: ["Whole route", "Ganze Strecke"], backToRoute: ["Back to route", "Zurück zur Route"], testDrive: ["Test drive", "Probefahrt"], toDest: ["To {name}", "Nach {name}"], destination: ["Destination", "Ziel"],
  // place card
  outdoor: ["Outdoor seating", "Plätze draußen"], wheelchair: ["wheelchair accessible", "rollstuhlgerecht"], wheelchairLimited: ["partly wheelchair accessible", "teils rollstuhlgerecht"], free: ["free", "kostenlos"], stars: ["{n} stars", "{n} Sterne"], seats: ["{n} seats", "{n} Plätze"],
  setHomeToast: ["Set as home", "Als Zuhause gesetzt"], setWorkToast: ["Set as work", "Als Arbeit gesetzt"], setHome: ["Set as home", "Als Zuhause"], setWork: ["Set as work", "Als Arbeit"], parkedHere: ["Parked here", "Hier geparkt"], parkedToast: ["Parking spot saved", "Parkplatz gemerkt"], parkedSince: ["since {t}", "seit {t}"],
  route: ["Route", "Route"], unsave: ["Remove from saved", "Nicht mehr merken"], save: ["Save", "Merken"], saved: ["Saved", "Gemerkt"], unsaved: ["Removed from saved", "Nicht mehr gemerkt"], call: ["Call", "Anrufen"], website: ["Website", "Webseite"], share: ["Share", "Teilen"], commonsPic: ["Picture on Wikimedia Commons", "Bild auf Wikimedia Commons"],
  closesSoon: ["Closes soon", "Schließt bald"], open: ["Open", "Offen"], opensSoon: ["Opens soon", "Öffnet bald"], closed: ["Closed", "Geschlossen"], until: ["until", "bis"], at: ["at", "um"], opens: ["· opens", "· öffnet"], allDay: ["open around the clock", "rund um die Uhr"],
  departures: ["Departures", "Abfahrten"], gate: ["Stand", "Steig"], track: ["Platform", "Gleis"], cancelled: ["cancelled", "entfällt"], onTime: ["on time", "pünktlich"], wikipedia: ["Wikipedia", "Wikipedia"], loadingDetails: ["Loading details", "Lädt Einzelheiten"],
  "day.0": ["Monday", "Montag"], "day.1": ["Tuesday", "Dienstag"], "day.2": ["Wednesday", "Mittwoch"], "day.3": ["Thursday", "Donnerstag"], "day.4": ["Friday", "Freitag"], "day.5": ["Saturday", "Samstag"], "day.6": ["Sunday", "Sonntag"], closedDay: ["closed", "geschlossen"],
  profileLabel: ["Elevation profile, {up} meters up, {down} meters down", "Höhenprofil, {up} Meter hinauf, {down} Meter hinunter"], up: ["{n} m up", "{n} m hinauf"], down: ["{n} m down", "{n} m hinunter"], highest: ["highest point {n} m", "höchster Punkt {n} m"],
  // route panel
  "mode.auto": ["Car", "Auto"], "mode.transit": ["Transit", "Bahn"], "mode.bicycle": ["Bike", "Rad"], "mode.pedestrian": ["Walk", "Zu Fuß"], pickDest: ["Choose destination", "Ziel wählen"], dropStop: ["Remove stop", "Halt entfernen"], swapEnds: ["Swap start and destination", "Start und Ziel tauschen"], addStop: ["Add stop", "Halt hinzufügen"],
  depart: ["Depart", "Abfahrt"], arrive: ["Arrive", "Ankunft"], "avoid.motorway": ["motorways", "Autobahn"], "avoid.toll": ["tolls", "Maut"], "avoid.ferry": ["ferries", "Fähre"], without: ["avoid", "ohne"], withh: ["allow", "mit"],
  clockTo: ["{a} to {b}", "{a} bis {b}"], transfers: ["{n} transfers", "{n} mal umsteigen"], transfer1: ["1 transfer", "1 mal umsteigen"], noTransfer: ["no transfers", "ohne Umstieg"], onFoot: ["on foot", "zu Fuß"], partlyCancelled: ["partly cancelled", "fällt teils aus"], realTime: ["real time", "Echtzeit"],
  go: ["Go", "Los"], directions: ["Directions", "Wegbeschreibung"], via: ["via {v}", "über {v}"], toll: ["Toll", "Maut"], ferry: ["Ferry", "Fähre"], otherRoute: ["Other route", "Andere Strecke"], bestRoute: ["Best route", "Beste Strecke"],
  calcLocal: ["Calculated on this device", "Auf diesem Gerät berechnet"], calcServer: ["Calculated by the FOSSGIS server", "Vom Server des FOSSGIS berechnet"], noConnection: ["No connection found.", "Keine Verbindung gefunden."],
  walkFor: ["{t} on foot", "{t} zu Fuß"], tripTo: ["to {x}", "nach {x}"], tripCancelled: ["This trip is cancelled.", "Diese Fahrt fällt aus."], stopsN: ["{n} stops, {t}", "{n} Halte, {t}"], stop1: ["1 stop, {t}", "1 Halt, {t}"],
  // routing errors
  routerCrashed: ["The router crashed.", "Der Router ist abgestürzt."],
  limitBicycle: ["bicycle routes", "Radrouten"], limitFoot: ["walking routes", "Fußwege"], limitCar: ["car routes", "Autorouten"],
  serverLimit: ["The server only calculates {what} up to {km} km as the crow flies.", "Der Server rechnet {what} nur bis {km} km Luftlinie."], serverLimitUnknown: ["The server is not set up for {what} of this length.", "Für {what} dieser Länge ist der Server nicht eingerichtet."],
  noWay: ["There is no way to get there.", "Dorthin führt kein Weg."], routeServerDown: ["The routing server is not answering right now.", "Der Routenserver antwortet gerade nicht."], timetableDown: ["The timetable service is not answering right now.", "Die Fahrplanauskunft antwortet gerade nicht."],
  routeServerOff: ["The routing server is switched off, and no region is saved.", "Der Routenserver ist ausgeschaltet, und es ist keine Region gespeichert."], noNetNoRegion: ["Without a connection and without a saved region no route can be calculated.", "Ohne Netz und ohne gespeicherte Region lässt sich keine Route berechnen."],
  outsideRegion: ["That lies outside the saved region ({name}).", "Das liegt außerhalb der gespeicherten Region ({name})."], noRoadInRegion: ["The saved region has no road there.", "Dort kennt die gespeicherte Region keine Straße."],
  // transit modes
  "tm.WALK": ["Walk", "Fußweg"], "tm.SUBURBAN": ["S-Bahn", "S-Bahn"], "tm.SUBWAY": ["Subway", "U-Bahn"], "tm.TRAM": ["Tram", "Tram"], "tm.BUS": ["Bus", "Bus"], "tm.COACH": ["Coach", "Fernbus"], "tm.REGIONAL": ["Regional train", "Regionalzug"], "tm.LONG": ["Long-distance train", "Fernzug"], "tm.NIGHT": ["Night train", "Nachtzug"], "tm.RAIL": ["Train", "Zug"],
  "tm.FERRY": ["Ferry", "Fähre"], "tm.FUNICULAR": ["Funicular", "Standseilbahn"], "tm.AERIAL": ["Cable car", "Seilbahn"], "tm.AIRPLANE": ["Flight", "Flug"], "tm.other": ["Ride", "Fahrt"], tmStart: ["Start", "Start"],
  // turn texts (router and Valhalla)
  "card.0": ["north", "Norden"], "card.1": ["northeast", "Nordosten"], "card.2": ["east", "Osten"], "card.3": ["southeast", "Südosten"], "card.4": ["south", "Süden"], "card.5": ["southwest", "Südwesten"], "card.6": ["west", "Westen"], "card.7": ["northwest", "Nordwesten"],
  onto: [" onto {x}", " auf {x}"], toward: [" toward {x}", " Richtung {x}"],
  "t.head": ["Head {dir}", "Richtung {dir}"], "t.headNamed": ["Head {dir} on {n}", "{n} Richtung {dir}"], "t.slightRight": ["Bear right{d}", "Leicht rechts{d}"], "t.right": ["Turn right{d}", "Rechts abbiegen{d}"], "t.sharpRight": ["Sharp right{d}", "Scharf rechts{d}"], "t.uturn": ["Make a U-turn", "Wenden"],
  "t.sharpLeft": ["Sharp left{d}", "Scharf links{d}"], "t.left": ["Turn left{d}", "Links abbiegen{d}"], "t.slightLeft": ["Bear left{d}", "Leicht links{d}"], "t.ramp": ["Take the ramp", "Auffahrt nehmen"], "t.rampTo": ["Take the ramp {x}", "Auffahrt {x} nehmen"],
  "t.exit": ["Take the exit", "Ausfahrt nehmen"], "t.exitTo": ["Take the exit {x}", "Ausfahrt {x} nehmen"], "t.straight": ["Continue straight{d}", "Geradeaus{d}"], "t.keepRight": ["Keep right{d}", "Rechts halten{d}"], "t.keepLeft": ["Keep left{d}", "Links halten{d}"], "t.merge": ["Merge{d}", "Einfädeln{d}"],
  "t.round": ["At the roundabout, take exit {n}{d}", "Im Kreisverkehr {n}. Ausfahrt{d}"], "t.roundIn": ["Enter the roundabout", "In den Kreisverkehr"], "t.ferry": ["Take the ferry", "Fähre nehmen"], "t.ferryNamed": ["Take the ferry {n}", "Fähre {n} nehmen"], "t.arrive": ["Destination reached", "Ziel erreicht"], "t.continue": ["Continue", "Weiter"],
  "t.continueOn": ["Continue on {n}", "Weiter auf {n}"], "t.continueStraight": ["Continue straight", "Geradeaus weiter"], "t.waypoint": ["Waypoint reached", "Zwischenziel erreicht"], toViaWord: ["toward", "Richtung"], ontoWord: ["onto", ""],
};
const IDX: Record<Lang, 0 | 1> = { en: 0, de: 1 };
export function t(key: string, v?: Record<string, string | number>): string {
  const e = T[key]; if (!e) return key;
  const s = e[IDX[current]]; return v ? s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? "")) : s;
}
