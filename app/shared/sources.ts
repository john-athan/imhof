// Every outside service the map talks to, in one place. All are open, keyless and run by communities or public bodies;
// each can be swapped for an instance of your own by changing its line here and its host in the CSP of client/index.html.
export const SRC = {
  tilejson: "https://tiles.openfreemap.org/planet",
  dem: "https://tiles.mapterhorn.com/{z}/{x}/{y}.webp",
  aerialBayern: "https://wmtsod1.bayernwolke.de/wmts/by_dop/smerc/{z}/{x}/{y}",
  satellite: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2017_3857/default/g/{z}/{y}/{x}.jpg",
  snow: "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/{layer}/default/{day}/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png",
  moon: "https://astrogeo-ard.s3.us-west-2.amazonaws.com/moon/basemaps/lroc_wac_mosaic/lroc_wac_mosaic_global_303ppd_v3/lroc_wac_mosaic_global_303ppd_v3.tif",
  weather: "https://api.open-meteo.com/v1/forecast",
  photon: "https://photon.komoot.io",
  nominatim: "https://nominatim.openstreetmap.org",
  valhalla: "https://valhalla1.openstreetmap.de",
  transit: "https://api.transitous.org/api",
  anzeiger: "https://xn--3n8h.kaleve.dev/", // optional external link, never fetched by Imhof
  wikidata: "https://www.wikidata.org/w/api.php",
  wikipedia: "https://{lang}.wikipedia.org/api/rest_v1/page/summary/",
  commons: "https://commons.wikimedia.org/w/api.php",
  commonsFile: "https://commons.wikimedia.org/wiki/Special:FilePath/",
};
export const CREDITS: { id: string; url: string }[] = [
  { id: "map", url: "https://www.openstreetmap.org/copyright" },
  { id: "terrain", url: "https://mapterhorn.com/attribution" },
  { id: "aerialBayern", url: "https://geodaten.bayern.de" },
  { id: "satellite", url: "https://s2maps.eu" },
  { id: "snow", url: "https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api" },
  { id: "weather", url: "https://open-meteo.com" },
  { id: "search", url: "https://photon.komoot.io" },
  { id: "routes", url: "https://valhalla.openstreetmap.de" },
  { id: "transit", url: "https://transitous.org/sources" },
  { id: "media", url: "https://commons.wikimedia.org" },
  { id: "moon", url: "https://doi.org/10.5066/P13URHTW" },
  { id: "moonNames", url: "https://planetarynames.wr.usgs.gov/" },
  { id: "voice", url: "https://huggingface.co/hexgrad/Kokoro-82M" },
  { id: "fonts", url: "https://openfontlicense.org" },
  { id: "icons", url: "https://github.com/mapbox/maki" },
  { id: "source", url: "https://github.com/john-athan/imhof" },
];
