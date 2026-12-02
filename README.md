<div align="center">

<img src="app/client/icons/icon.svg" width="96" alt="Imhof">

# Imhof

**A map for Android without Google that is a pleasure to look at.**

<img src="assets/screenshot.png" alt="The Zugspitze from the north in evening light, as Imhof draws it" width="320">

</div>

Named after Eduard Imhof, who painted the Swiss relief maps. His rules are the structure: light from the northwest, warm slopes and violet shadows, haze in the valleys, italics for water and peaks. The map follows the clock through four lights, and in a city the buildings cast the shadow they cast right now.

## What it does

- Map, terrain and aerial imagery, flat, in 3D and as a globe. Contour lines in the terrain view.
- Search, categories, place cards with opening hours, photos and departures.
- Routes by car, bike, foot and public transport with live delays; elevation profile; stops on the way.
- Turn-by-turn guidance, also with the screen off. The voice is recorded, so no speech engine is needed.
- Without net, routes by car, bike and foot are computed on the phone inside a saved region, rerouting included.
- Offline areas, saved places, and links from other apps (`geo:`, `google.navigation:`, Google, Apple and OSM map links).

## How it is built

`app/` is the whole application: Svelte and MapLibre GL JS, built by Bun. `android/` is a WebView around it with the platform's location, sensors and media, and no libraries. There is no server: it talks straight to the open services in [`app/shared/sources.ts`](app/shared/sources.ts), and swapping one for your own instance is a change of one line there plus its host in the Content-Security-Policy of [`app/client/index.html`](app/client/index.html), which otherwise blocks it.

| | |
| --- | --- |
| `cd app && bun run build.ts && bun tools/serve.ts` | in a browser |
| `cd android && ./gradlew assembleRelease` | the APK (after the build above) |
| `cd app && bun tools/graph/build.ts <out.imr> <name> <w,s,e,n> <extract.osm.pbf>...` | a region file for the router, from [Geofabrik](https://download.geofabrik.de) extracts |
| `tools/validate.sh` | every check |

## The router

`app/shared/router/`, 9 KB in the app, no library. Main roads lie in coarse cells, everything else in fine ones, so a long trip reads little; shapes and names are read only for the finished route. Bavaria is 141 MB and takes half a minute to build, with western Austria 194 MB. `app/tools/graph/referee.ts` compares it with the FOSSGIS Valhalla server, one request every 1.5 seconds.

It does not know hills, time-dependent closures, or bans that run over a whole way.

Not possible with open data: live traffic, reviews, street-level imagery everywhere. Search and public transport need a connection, and so do routes outside a saved region.

Saved places and history stay on the phone: they are not part of Android backup or device transfer, so a new phone starts empty.
