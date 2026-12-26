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
  "point.sharedPrivacy": ["Loading nearby details shares this point with external services. Online routing shares your start and destination.", "Für Infos zur Umgebung wird dieser Punkt an externe Dienste gesendet. Online-Routen teilen Start und Ziel."],
  "point.loadShared": ["Load nearby details online", "Umgebung online laden"],
  "trip.arrival": ["Arrive by {time}", "Ankunft bis {time}"],
  "trip.search": ["Search with Photon", "Mit Photon suchen"],
  "trip.privacy": ["Search sends this address and the map area to Photon.", "Die Suche sendet die Adresse und den Kartenausschnitt an Photon."],
  "trip.pick": ["Pick the destination to plan from your location.", "Wähle das Ziel für die Route von deinem Standort."],
  "trip.route": ["Online routing shares the endpoints with the route service. Transit also sends the arrival time.", "Online werden Start und Ziel an den Routendienst gesendet. Beim ÖPNV kommt die Ankunftszeit dazu."],
  "trip.guide": ["Planning a route ends your current guidance.", "Beim Planen endet die laufende Navigation."],
  "trip.expired": ["The arrival time has passed.", "Die Ankunftszeit ist vorbei."],
  "trip.leave": ["Leave by {time}", "Spätestens um {time} los"],
  "trip.estimate": ["Estimated with no extra time for delays.", "Schätzung ohne Zeit für Verzögerungen."],
  "trip.late": ["This route arrives too late.", "Mit dieser Route kommst du zu spät."],
  "trip.cancelled": ["Part of this trip is cancelled.", "Ein Teil dieser Verbindung fällt aus."],
  "trip.passed": ["Departure time has passed.", "Die Abfahrtszeit ist vorbei."],
  "trip.clear": ["Remove arrival time", "Ankunftszeit entfernen"],
  "trip.board": ["Check reliability on Anzeiger", "Zuverlässigkeit im Anzeiger prüfen"],
  "trip.send": ["Opens in your browser with {from} to {to} at {at} (Berlin time).", "Öffnet im Browser die Suche von {from} nach {to} um {at} Uhr (Berliner Zeit)."],
  "places.export": ["Export places", "Orte exportieren"],
  "places.import": ["Import places", "Orte importieren"],
  "places.help": ["Import GeoJSON or a Google Saved CSV. Export starred places with coordinates as GeoJSON. History and shortcuts stay here.", "Importiere GeoJSON oder eine CSV aus Google Gespeichert. Exportiere Favoriten mit Koordinaten als GeoJSON. Verlauf und Kurzbefehle bleiben hier."],
  "places.preview": ["{new} new, {existing} already saved or repeated. Existing places stay as they are.", "{new} neu, {existing} schon enthalten oder doppelt. Gespeicherte Orte bleiben unverändert."],
  "places.add": ["Add places ({n})", "Orte hinzufügen ({n})"],
  "places.invalid": ["Choose GeoJSON points or a Saved CSV with title and URL. Up to 5,000 places and 2 MiB.", "Wähle GeoJSON mit Punkten oder eine CSV mit Titel und URL. Bis zu 5.000 Orte und 2 MiB."],
  "places.limit": ["The combined list cannot be exported. Reduce the list and try again.", "Die gesamte Liste lässt sich so nicht exportieren. Versuche es mit weniger Orten."],
  "places.pending": ["{n} without a position. Tap a name to locate it. Unresolved entries will be skipped.", "{n} ohne Position. Tippe auf einen Namen, um den Ort zuzuordnen. Offene Einträge werden übersprungen."],
  "places.where": ["Enter a name, address or latitude, longitude", "Name, Adresse oder Breitengrad, Längengrad"],
  "places.lookup": ["Coordinates work offline. Searching with Photon sends this text and the map area. Pick a result for the preview.", "Koordinaten funktionieren offline. Die Suche sendet diesen Text und den Kartenausschnitt an Photon. Tippe auf ein Ergebnis für die Vorschau."],
  "places.written": ["Places exported", "Orte exportiert"],
  "places.failed": ["Could not save places. Check free space and try again.", "Speichern fehlgeschlagen. Prüfe den freien Speicher und versuche es erneut."],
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
  "moon": ["Moon", "Mond"], "moonGo": ["Fly to the Moon", "Zum Mond fliegen"], "earthGo": ["Back to Earth", "Zurück zur Erde"], "moonOffline": ["Finer pictures of the Moon need a connection", "Feinere Mondbilder brauchen eine Verbindung"],
  "credit.moon": ["Moon", "Mond"], "who.moon": ["LROC wide angle mosaic: NASA, GSFC, Arizona State University, served by the USGS", "LROC-Weitwinkelmosaik: NASA, GSFC, Arizona State University, bereitgestellt vom USGS"], "credit.moonNames": ["Names on the Moon", "Namen auf dem Mond"], "who.moonNames": ["Gazetteer of Planetary Nomenclature, IAU and USGS", "Gazetteer of Planetary Nomenclature, IAU und USGS"],
  "credit.map": ["Map", "Karte"], "credit.terrain": ["Terrain", "Gelände"], "credit.aerialBayern": ["Aerial imagery, Bavaria", "Luftbild Bayern"], "credit.satellite": ["Satellite", "Satellit"], "credit.weather": ["Weather", "Wetter"], "who.weather": ["Open-Meteo.com, CC BY 4.0", "Open-Meteo.com, CC BY 4.0"], "credit.snow": ["Snow line", "Schneegrenze"], "who.snow": ["NASA GIBS, VIIRS snow cover", "NASA GIBS, VIIRS-Schneebedeckung"], "credit.search": ["Search", "Suche"], "credit.routes": ["Routes", "Routen"], "credit.transit": ["Public transport", "Bus und Bahn"], "credit.media": ["Pictures and texts", "Bilder und Texte"], "credit.voice": ["Voice", "Stimme"], "credit.fonts": ["Fonts", "Schriften"], "credit.icons": ["Icons", "Symbole"], "credit.source": ["Source code", "Quellcode"],
  "who.map": ["OpenStreetMap contributors, OpenMapTiles, OpenFreeMap", "OpenStreetMap-Mitwirkende, OpenMapTiles, OpenFreeMap"], "who.terrain": ["Mapterhorn and the surveying agencies", "Mapterhorn und die Vermessungsämter"], "who.aerialBayern": ["Bavarian Surveying Administration, CC BY 4.0", "Bayerische Vermessungsverwaltung, CC BY 4.0"],
  "who.satellite": ["Sentinel-2 cloudless 2017 by EOX, modified Copernicus Sentinel data, CC BY 4.0", "Sentinel-2 cloudless 2017 von EOX, veränderte Copernicus-Sentinel-Daten, CC BY 4.0"], "who.search": ["Photon (komoot) and Nominatim", "Photon (komoot) und Nominatim"], "who.routes": ["Valhalla on the server of FOSSGIS e. V., an own router without a connection", "Valhalla auf dem Server des FOSSGIS e. V., ohne Netz eigener Router"],
  "who.transit": ["Transitous", "Transitous"], "who.media": ["Wikimedia Commons and Wikipedia", "Wikimedia Commons und Wikipedia"], "who.voice": ["Kokoro-82M (af_heart), Apache 2.0, recorded ahead of time", "Kokoro-82M (af_heart), Apache 2.0, vorab aufgenommen"],
  "who.fonts": ["Barlow and Source Serif 4, OFL", "Barlow und Source Serif 4, OFL"], "who.icons": ["Maki by Mapbox, CC0", "Maki von Mapbox, CC0"], "who.source": ["MIT licence, github.com/john-athan/imhof", "MIT-Lizenz, github.com/john-athan/imhof"],
  // layers
  "base.karte": ["Map", "Karte"], "base.gelaende": ["Terrain", "Gelände"], "base.luftbild": ["Aerial", "Luftbild"], light: ["Light", "Licht"], timeOfDay: ["Auto", "Uhrzeit"],
  "light.morgen": ["Morning", "Morgen"], "light.mittag": ["Noon", "Mittag"], "light.abend": ["Evening", "Abend"], "light.nacht": ["Night", "Nacht"],
  belowHorizon: ["below the horizon", "unter dem Horizont"], sunHigh: ["{n}° high", "{n}° hoch"], sunAt: ["Sun at {t}", "Sonne um {t}"], sunLabel: ["Time of day for the sun's position", "Uhrzeit für Sonnenstand"], backToNow: ["Back to now", "Zurück zu jetzt"],
  weather: ["Live weather", "Wetter jetzt"], weatherHint: ["Rain, snow, clouds and wind in the tilted view", "Regen, Schnee, Wolken und Wind in der geneigten Ansicht"], weatherLooking: ["Looking up the weather on the way", "Wetter unterwegs wird gesucht"], weatherNoAhead: ["No forecast for the way: no connection, or too far ahead", "Keine Vorhersage für den Weg: keine Verbindung oder zu weit voraus"], cloudsAt: ["clouds from {h}", "Wolken ab {h}"],
  cloudWhole: ["In cloud the whole way.", "Die ganze Strecke in Wolken."], cloudInside: ["In cloud from {h}, {a} to {b}.", "In Wolken ab {h}, {a} bis {b}."], cloudOver: ["Clouds stay above you, from {h}.", "Die Wolken bleiben über dir, ab {h}."], cloudUnder: ["You walk above the clouds, they reach {h}.", "Du bist über den Wolken, sie reichen bis {h}."], cloudNone: ["No clouds on the way.", "Keine Wolken unterwegs."],
  rainFrom: ["Rain from {t}.", "Regen ab {t}."], snowFrom: ["Snow from {t}.", "Schnee ab {t}."], clouds: ["Clouds", "Wolken"], meltAt: ["snow above {h}", "Schnee ab {h}"], aheadPace: ["With the climb about {t}.", "Mit dem Anstieg etwa {t}."], aheadNote: ["Forecast. Cloud heights are often 150 m off.", "Vorhersage. Wolkenhöhen liegen oft 150 m daneben."], profileAhead: ["Clouds in grey, snowfall limit dashed", "Wolken grau, Schneefallgrenze gestrichelt"],
  weatherNone: ["No answer yet", "Noch keine Antwort"], windAt: ["wind {n} km/h", "Wind {n} km/h"], snowsAbove: ["snow falls above {h}", "Schneefall ab {h}"],
  "sky.clear": ["Clear", "Klar"], "sky.fair": ["Fair", "Heiter"], "sky.cloudy": ["Cloudy", "Bewölkt"], "sky.fog": ["Fog", "Nebel"], "sky.drizzle": ["Drizzle", "Niesel"], "sky.rain": ["Rain", "Regen"], "sky.snow": ["Snow", "Schnee"], "sky.storm": ["Thunderstorm", "Gewitter"],
  "way.title": ["On the way", "Unterwegs"], "way.height": ["Height", "Höhe"], "way.temp": ["Temperature", "Temperatur"], "way.wind": ["Wind", "Wind"], "way.rain": ["Rain", "Regen"], "way.snow": ["Snow", "Schnee"], "way.clouds": ["Clouds and fog", "Wolken und Nebel"], "way.sight": ["Visibility", "Sicht"], "way.lying": ["Snow on the ground", "Schnee am Boden"],
  "way.range": ["{a} to {b}", "{a} bis {b}"], "way.feels": ["feels like {n}° at the coldest", "gefühlt bis {n}°"], "way.gusts": ["gusts up to {n} km/h, around {t}", "Böen bis {n} km/h, gegen {t}"], "way.dry": ["None", "Keiner"], "way.when": ["{a} to {b}, up to {n} mm an hour", "{a} bis {b}, bis {n} mm pro Stunde"], "way.trace": ["Under {n}", "Unter {n}"],
  "way.in": ["{n} % of the time in cloud", "{n} % der Zeit in Wolken"], "way.above": ["Above you", "Über dir"], "way.clear": ["None", "Keine"], "way.base": ["lowest base at {h}", "Untergrenze ab {h}"], "way.up": ["up to {n} m", "bis {n} m"], "way.more": ["Show the weather on the way", "Wetter unterwegs zeigen"], "way.gustsShort": ["gusts {n} km/h", "Böen {n} km/h"], "way.inShort": ["{n} % in cloud", "{n} % in Wolken"],
  "cam.title": ["Webcams nearby", "Webcams in der Nähe"], "cam.one": ["Webcam", "Webcam"], "cam.looks": ["looks {d}", "Blick nach {d}"],
  "point.marked": ["Marked point", "Markierter Punkt"], "point.kind": ["Point", "Punkt"], "point.title": ["At this point", "An diesem Punkt"], "point.height": ["Height", "Höhe"], "point.slope": ["{n}° steep, facing {d}", "{n}° steil, nach {d}"], "point.flat": ["flat", "flach"],
  "dir.0": ["north", "Norden"], "dir.1": ["northeast", "Nordosten"], "dir.2": ["east", "Osten"], "dir.3": ["southeast", "Südosten"], "dir.4": ["south", "Süden"], "dir.5": ["southwest", "Südwesten"], "dir.6": ["west", "Westen"], "dir.7": ["northwest", "Nordwesten"],
  "point.air": ["Weather", "Wetter"], "point.airAt": ["Weather, {t}", "Wetter, {t}"], "point.feels": ["feels like {n}°, humidity {h} %", "gefühlt {n}°, Feuchte {h} %"], "point.wind": ["Wind", "Wind"], "point.gusts": ["from the {d}, gusts {n} km/h", "aus {d}, Böen {n} km/h"],
  "point.clouds": ["Clouds", "Wolken"], "point.in": ["In the cloud", "In den Wolken"], "point.inTo": ["from {a} to {b}", "von {a} bis {b}"], "point.over": ["From {h}", "Ab {h}"], "point.overBy": ["{n} above here", "{n} höher als hier"], "point.under": ["Below here", "Unterhalb"], "point.underTo": ["they reach {h}", "sie reichen bis {h}"], "point.noCloud": ["None", "Keine"], "point.sight": ["visibility {d}", "Sicht {d}"],
  "point.snow": ["Snow", "Schnee"], "point.cm": ["About {n} cm", "Etwa {n} cm"], "point.noSnow": ["None lying", "Keiner liegt"], "point.falls": ["falls as snow above {h}", "Schneefall ab {h}"],
  "point.sun": ["Sun, when clear", "Sonne, wenn es klar ist"], "point.noSun": ["Not today", "Heute nicht"], "point.span": ["{a} to {b}", "{a} bis {b}"], "point.behind": ["mountains counted in", "Berge mitgerechnet"],
  "point.ground": ["Ground", "Untergrund"], "point.where": ["Where", "Wo"], "point.days": ["The next days", "Die nächsten Tage"], "point.read": ["Articles nearby", "Artikel in der Nähe"], "point.photos": ["Photos nearby", "Fotos in der Nähe"], "point.noPhotos": ["No photos within 3 km", "Keine Fotos im Umkreis von 3 km"], "point.photosFail": ["Photos did not load", "Fotos wurden nicht geladen"],
  "photo.view": ["Photo", "Foto"], "photo.where": ["taken {m} to the {d}", "{m} im {d} aufgenommen"], "photo.here": ["taken here", "hier aufgenommen"], "photo.show": ["Show on map", "Auf der Karte"], "photo.close": ["Close photo", "Foto schließen"], "photo.of": ["{i} of {n}", "{i} von {n}"],
  "ground.wood": ["Forest", "Wald"], "ground.grass": ["Meadow", "Wiese"], "ground.farmland": ["Field", "Acker"], "ground.ice": ["Glacier", "Gletscher"], "ground.sand": ["Sand", "Sand"], "ground.rock": ["Rock", "Fels"], "ground.wetland": ["Wetland", "Moor"], "ground.water": ["Water", "Wasser"], "ground.residential": ["Housing", "Wohngebiet"], "ground.commercial": ["Offices", "Gewerbe"], "ground.industrial": ["Industry", "Industrie"], "ground.retail": ["Shops", "Geschäfte"], "ground.cemetery": ["Cemetery", "Friedhof"], "ground.quarry": ["Quarry", "Steinbruch"], "ground.military": ["Military area", "Militärgelände"], "ground.pitch": ["Pitch", "Sportplatz"], "ground.railway": ["Railway land", "Bahngelände"],
  snow: ["Snow line", "Schneegrenze"], snowHint: ["Where snow lies, seen by satellite", "Wo Schnee liegt, vom Satelliten gesehen"], snowOff: ["off", "aus"], snowLooking: ["Looking for snow", "Schnee wird gesucht"], snowCloudy: ["Not seen: too cloudy, or no connection", "Nicht zu sehen: zu viele Wolken oder keine Verbindung"], snowCloser: ["Zoom in to see it", "Zum Anzeigen näher heran"],
  snowAbout: ["About {h}, {when}", "Etwa {h}, {when}"], snowAll: ["Snow down to the valley, {when}", "Schnee bis ins Tal, {when}"], snowNone: ["No snow here, {when}", "Hier kein Schnee, {when}"], snowValley: ["to the valley", "bis ins Tal"], snowNoneShort: ["no snow", "kein Schnee"], seenToday: ["seen today", "heute gesehen"], seenYesterday: ["seen yesterday", "gestern gesehen"], seenDays: ["seen {n} days ago", "vor {n} Tagen gesehen"],
  relief3d: ["Terrain in 3D", "Gelände in 3D"], relief3dHint: ["Mountains rise when the map is tilted", "Berge stehen auf, wenn die Karte geneigt ist"], rails: ["Rail lines", "Bahnlinien"], railsHint: ["Highlight tracks, tunnels too", "Schienen hervorheben, auch im Tunnel"],
  // offline areas
  areasHint: ["Save this map and terrain for offline use. The centre goes to Photon for a name. You can check saved tiles offline.", "Speichere Karte und Gelände für unterwegs. Für den Namen geht die Mitte des Ausschnitts an Photon. Du kannst gespeicherte Kacheln offline prüfen."],
  areaMissing: ["{count} tiles are missing. Try again online.", "{count} Kacheln fehlen. Versuch es mit Netz noch einmal."],
  areaMissingOne: ["One tile is missing. Try again online.", "Eine Kachel fehlt. Versuch es mit Netz noch einmal."],
  areaEmpty: ["No map data available. Try again online.", "Keine Kartendaten verfügbar. Versuch es mit Netz noch einmal."],
  areaCheck: ["Check offline", "Offline prüfen"],
  areaRetry: ["Download missing tiles", "Fehlende Kacheln laden"],
  areaChecked: ["{count} saved tiles can be read offline.", "{count} gespeicherte Kacheln sind offline lesbar."],
  areaBlank: ["The provider had no data for {count} tiles.", "Für {count} Kacheln hat der Anbieter keine Daten geliefert."],
  areaBlankOne: ["The provider had no data for one tile.", "Für eine Kachel hat der Anbieter keine Daten geliefert."],
  areaStorage: ["Check your device storage and try again.", "Prüfe den Gerätespeicher und versuche es noch einmal."],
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
