<div align="center">

<img src="fastlane/metadata/android/en-US/images/icon.png" width="96" alt="Imhof icon">

# Imhof

**A map for Android without Google that is a pleasure to look at.**

<img src="fastlane/metadata/android/en-US/images/phoneScreenshots/01.png" alt="The Matterhorn in tilted relief, as Imhof draws it" width="320">

[<img src="https://fdroid.gitlab.io/artwork/badge/get-it-on.png" alt="Get it on F-Droid" height="80">](https://f-droid.org/packages/dev.kaleve.imhof)

</div>

Named after Eduard Imhof, who painted the Swiss relief maps. His rules are the structure: light from the northwest, warm slopes and violet shadows, haze in the valleys, italics for water and peaks. The map follows the clock through four lights, and in a city the buildings cast the shadow they cast right now.

## What it does

- Map, terrain and aerial imagery, flat, in 3D and as a globe. Contour lines in the terrain view.
- Search, categories, place cards with opening hours, photos and departures.
- The snow line, as satellites last saw it: a line on the map, white above it.
- The weather of this quarter of an hour in the tilted view: rain, snow above the height where it melts, clouds at their forecast height with their shadows on the ground, and the wind that slants them.
- The weather on the elevation profile of a walk or ride, for the hour you get to each place: when you are in cloud, where snow turns to rain, how cold it is.
- Routes by car, bike, foot and public transport with live delays; elevation profile; stops on the way.
- Turn-by-turn guidance, also with the screen off. The voice is recorded, so no speech engine is needed.
- Without net, routes by car, bike and foot are computed on the phone inside a saved region, rerouting included.
- Offline areas, saved places, and links from other apps (`geo:`, `google.navigation:`, Google, Apple and OSM map links).

## How it is built

`app/` is the whole application: Svelte and MapLibre GL JS, built by Bun. `android/` is a WebView around it with the platform's location, sensors and media, and no libraries. There is no server: it talks straight to the open services in [`app/shared/sources.ts`](app/shared/sources.ts), and swapping one for your own instance is a change of one line there plus its host in the Content-Security-Policy of [`app/client/index.html`](app/client/index.html), which otherwise blocks it.

## Privacy

No account, no analytics, no ads, no Google services. Your position is read on the phone, to show you and to guide you; it leaves the phone only as the start of a route or a place lookup around you. Saved places and history stay on the device and are not part of Android backup. What each host receives:

| Host | Receives | For |
| --- | --- | --- |
| tiles.openfreemap.org | the map tiles of the area you look at | map |
| tiles.mapterhorn.com | terrain tiles of that area | relief, 3D, contour lines |
| wmtsod1.bayernwolke.de, tiles.maps.eox.at | image tiles of that area, when the layer is on | aerial and satellite layers |
| gibs.earthdata.nasa.gov (NASA) | the snow picture tiles of the region you look at, unless the snow line is off | snow line |
| api.open-meteo.com | a place you open and the lowest ground near it, unless the weather is off; 25 points across the area you look at and up to 12 along a walk or ride, unless the weather is off | weather now and at the hour you start |
| photon.komoot.io | the search text; coordinates of a tapped place | search, place lookup |
| nominatim.openstreetmap.org | the OSM id of a place; coordinates of a point you mark | place details, where a point is |
| valhalla1.openstreetmap.de (FOSSGIS) | start, end and mode of a route | routes |
| api.transitous.org | start and end of a trip, a stop | public transport, departures |
| wikidata.org, wikipedia.org, commons.wikimedia.org | the wikidata id or file name of a place; coordinates of a place you open | texts, articles and photos nearby |

Each host also sees your IP address and the app's user agent, as any web request does. The app asks for the location permission only when you ask it to show or follow your position. The permissions it declares: internet, network state, coarse and fine location, a foreground service of type location and notifications (guiding with the screen off), wake lock, vibrate. All hosts are listed in [`app/shared/sources.ts`](app/shared/sources.ts) and in the Content-Security-Policy of [`app/client/index.html`](app/client/index.html), which blocks every other one.

## Build

Versions are pinned in files: Bun in [`app/.bun-version`](app/.bun-version), Java in [`android/.java-version`](android/.java-version), Gradle in the wrapper. The web app is built first, the APK packs its `app/dist`.

| | |
| --- | --- |
| `cd app && bun install --frozen-lockfile && bun run build.ts && bun tools/serve.ts` | in a browser |
| `cd android && ./gradlew assembleRelease` | the APK (after the build above) |
| `cd app && bun tools/graph/build.ts <out.imr> <name> <w,s,e,n> <extract.osm.pbf>...` | a region file for the router, from [Geofabrik](https://download.geofabrik.de) extracts |
| `tools/validate.sh` | every check, including the store metadata |

The F-Droid build route is in [`fdroid-submission/dev.kaleve.imhof.yml`](fdroid-submission/dev.kaleve.imhof.yml).

## The router

`app/shared/router/`, 9 KB in the app, no library. Main roads lie in coarse cells, everything else in fine ones, so a long trip reads little; shapes and names are read only for the finished route. Bavaria is 141 MB and takes half a minute to build, with western Austria 194 MB. `app/tools/graph/referee.ts` compares it with the FOSSGIS Valhalla server, one request every 1.5 seconds.

It does not know hills, time-dependent closures, or bans that run over a whole way.

The weather is what the models of the national services say for the current quarter of an hour, not a radar picture: a small shower can be missing or a little off. Clouds are drawn where the models see at least half the sky covered at a height; against the reports of 35 airports on one morning half of the cloud bases were within 155 m, so fog in a single valley can be missed. Open-Meteo is free for non-commercial use.

Not possible with open data: live traffic, reviews, street-level imagery everywhere. Search and public transport need a connection, and so do routes outside a saved region.

Saved places and history stay on the phone: they are not part of Android backup or device transfer, so a new phone starts empty.

## Licence

MIT, see [LICENSE](LICENSE). Fonts, icons, the voice, npm packages, map data and services, with their licences, are in [THIRD_PARTY.md](THIRD_PARTY.md).
