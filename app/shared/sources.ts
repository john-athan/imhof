// Every outside service the map talks to, in one place. All are open, keyless and run by communities or public bodies;
// each can be swapped for an instance of your own by changing its line here and its host in the CSP of client/index.html.
export const SRC = {
  tilejson: "https://tiles.openfreemap.org/planet",
  dem: "https://tiles.mapterhorn.com/{z}/{x}/{y}.webp",
  aerialBayern: "https://wmtsod1.bayernwolke.de/wmts/by_dop/smerc/{z}/{x}/{y}",
  satellite: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg",
  photon: "https://photon.komoot.io",
  nominatim: "https://nominatim.openstreetmap.org",
  valhalla: "https://valhalla1.openstreetmap.de",
  transit: "https://api.transitous.org/api",
  wikidata: "https://www.wikidata.org/w/api.php",
  wikipedia: "https://de.wikipedia.org/api/rest_v1/page/summary/",
  commonsFile: "https://commons.wikimedia.org/wiki/Special:FilePath/",
};
export const CREDITS: { what: string; who: string; url: string }[] = [
  { what: "Karte", who: "OpenStreetMap-Mitwirkende, OpenMapTiles, OpenFreeMap", url: "https://www.openstreetmap.org/copyright" },
  { what: "Gelände", who: "Mapterhorn und die Vermessungsämter", url: "https://mapterhorn.com/attribution" },
  { what: "Luftbild Bayern", who: "Bayerische Vermessungsverwaltung, CC BY 4.0", url: "https://geodaten.bayern.de" },
  { what: "Satellit", who: "Sentinel-2 cloudless 2020 von EOX, Copernicus-Daten, CC BY-NC-SA 4.0", url: "https://s2maps.eu" },
  { what: "Suche", who: "Photon (komoot) und Nominatim", url: "https://photon.komoot.io" },
  { what: "Routen", who: "Valhalla auf dem Server des FOSSGIS e. V., ohne Netz eigener Router", url: "https://valhalla.openstreetmap.de" },
  { what: "Bus und Bahn", who: "Transitous", url: "https://transitous.org/sources" },
  { what: "Bilder und Texte", who: "Wikimedia Commons und Wikipedia", url: "https://commons.wikimedia.org" },
  { what: "Stimme", who: "Kokoro-82M (af_heart), Apache 2.0, vorab aufgenommen", url: "https://huggingface.co/hexgrad/Kokoro-82M" },
  { what: "Schriften", who: "Barlow und Source Serif 4, OFL", url: "https://openfontlicense.org" },
  { what: "Symbole", who: "Maki von Mapbox, CC0", url: "https://github.com/mapbox/maki" },
];
