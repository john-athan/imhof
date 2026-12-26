# Third-party material in Imhof

Imhof is MIT licensed. Its own source was written for this project. This file
records the material that came from elsewhere and the obligations attached to it.
Everything below is bundled in the APK or fetched while building it, unless it is
named a service.

## Fonts (`app/vendor/fonts`)

| Font | Files | License | Copyright |
| --- | --- | --- | --- |
| Barlow | Barlow-400, -500, -600, -700 | SIL OFL 1.1 | Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow) |
| Barlow Semi Condensed | BarlowSemiCondensed-500, -600 | SIL OFL 1.1 | Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow) |
| Source Serif 4 | SourceSerif4-500i | SIL OFL 1.1 | Copyright 2014 to 2021 Adobe Systems Incorporated (http://www.adobe.com/), with Reserved Font Name 'Source' |

The copyright and license lines are the ones in each font's own name table. The
license text is at https://openfontlicense.org. The fonts are used unmodified and
are not sold on their own, which is what the OFL asks.

## Icons (`app/vendor/maki`, `app/client/map/maki.json`)

The Maki icon set by Mapbox, https://github.com/mapbox/maki, released under
CC0 1.0 (public domain dedication). `app/tools/maki.ts` turns the SVG files into
`maki.json`, the path strings the map draws.

## Voice (`app/vendor/voice`)

The spoken guidance is pre-rendered, not synthesized on the phone. The clips were
generated with Kokoro-82M (Apache-2.0, https://huggingface.co/hexgrad/Kokoro-82M),
voice `af_heart`, through the Kokoro bundle of the sibling project peppermint.
The audio files are the output of that run and belong to this project. To record
them again, or only the missing ones, run `bun tools/voice.ts <work folder>` in
`app/`; the wording is in `app/shared/voice.ts`. Nothing of the model ships in the
app.

## npm packages bundled into the web app

`app/bun.lock` pins every version with a sha512 hash, and `bun install
--frozen-lockfile` refuses anything else. Two direct dependencies:

| Package | Version | License |
| --- | --- | --- |
| maplibre-gl | see `app/package.json` | BSD-3-Clause (Copyright (c) 2023, MapLibre contributors) |
| svelte | see `app/package.json` | MIT (Copyright (c) 2016-2025 Svelte Contributors) |

Their dependencies, as resolved in `app/bun.lock`. Some of them (acorn, esrap,
magic-string, zimmerframe and the like) only run inside the Svelte compiler at
build time and do not reach the APK.

| License | Packages |
| --- | --- |
| BSD-3-Clause | @mapbox/vector-tile, pbf |
| BSD-2-Clause | @mapbox/tiny-sdf, @mapbox/unitbezier |
| ISC | @mapbox/point-geometry, @maplibre/geojson-vt, @maplibre/maplibre-gl-style-spec, earcut, kdbush, potpack, quickselect, tinyqueue |
| MIT | @jridgewell/* (gen-mapping, remapping, resolve-uri, sourcemap-codec, trace-mapping), @mapbox/jsonlint-lines-primitives, @maplibre/vt-pbf, @sveltejs/acorn-typescript, @types/estree, @types/geojson, acorn, bidi-js, clsx, devalue, esm-env, esrap, gl-matrix, is-reference, json-stringify-pretty-compact, locate-character, magic-string, minimist, murmurhash-js, protocol-buffers-schema, require-from-string, zimmerframe, zustand |
| MIT OR Apache-2.0 | @maplibre/mlt |
| Apache-2.0 | aria-query, axobject-query |

Each package keeps its own license file in `node_modules` after `bun install`.

## Android build

`android/` has no runtime dependencies: an Activity, a WebView and the platform's
own location, sensors and media. Gradle fetches only build tooling (the Android
Gradle plugin and JUnit for the unit tests, which are not in the APK).
`android/gradle/wrapper/gradle-wrapper.jar` is the unmodified Gradle wrapper,
Apache-2.0, Copyright Gradle Inc. The wrapper pins the Gradle distribution with a
sha256.

## Data and services

Imhof has no server. It talks to these, each under its own terms; the app shows
the credits in its own screen (`app/shared/sources.ts`).

| What | Who | Terms |
| --- | --- | --- |
| Map data | OpenStreetMap contributors, served as OpenMapTiles vector tiles by OpenFreeMap | ODbL 1.0, https://www.openstreetmap.org/copyright |
| Webcam positions and links (`app/vendor/webcams.json`) | OpenStreetMap contributors, by `app/tools/webcams.ts` | ODbL 1.0; the pictures belong to their operators and are only linked |
| Terrain | Mapterhorn and the surveying offices behind it | https://mapterhorn.com/attribution |
| Aerial imagery, Bavaria | Bayerische Vermessungsverwaltung | CC BY 4.0 |
| Weather | Open-Meteo.com, from the models of the national weather services | CC BY 4.0, https://open-meteo.com/en/licence (the hosted service is for non-commercial use) |
| Snow cover | NASA GIBS, VIIRS NDSI snow cover (NOAA-20, NOAA-21) | free and open, https://www.earthdata.nasa.gov/engage/open-data-services-software-policies/data-use-guidance |
| Moon picture (`app/vendor/moon`, finer pieces from the USGS) | LROC wide angle camera global mosaic v3, NASA/GSFC/Arizona State University, USGS Astrogeology Science Center, https://doi.org/10.5066/P13URHTW | PDDL 1.0 (public domain) |
| Names on the Moon (`app/vendor/moon/names.json`) | Gazetteer of Planetary Nomenclature, IAU and USGS, by `app/tools/moon.ts` | public domain |
| Coastlines of the small Earth (`app/vendor/moon/earth.webp`) | Natural Earth, by way of world-atlas | public domain |
| Satellite imagery | Sentinel-2 cloudless 2017 by EOX, modified Copernicus Sentinel data | CC BY 4.0, https://s2maps.eu (later editions are CC BY-NC-SA and not used) |
| Search and addresses | Photon (komoot), Nominatim (OpenStreetMap) | usage policies of both |
| Routes | Valhalla on the server of FOSSGIS e. V. | usage policy of the server |
| Public transport | Transitous | https://transitous.org/sources |
| Place texts and photos | Wikidata, Wikipedia, Wikimedia Commons | per file, shown with the photo |

Offline routing uses region files built from OpenStreetMap extracts (Geofabrik),
ODbL as well, with `app/tools/graph/build.ts`.

## Inspiration

Eduard Imhof (1895 to 1986) painted the Swiss relief maps whose rules this app
follows: light from the northwest, warm slopes, violet shadows, haze in the
valleys. The rules are a method, not code or artwork; none of his maps are used.
