<div align="center">

<img src="fastlane/metadata/android/en-US/images/icon.png" width="96" alt="Imhof icon">

# Imhof

**A map for Android without Google that is a pleasure to look at.**

<img src="fastlane/metadata/android/en-US/images/phoneScreenshots/01.png" alt="The Matterhorn in tilted relief, as Imhof draws it" width="320">

Download the APK from the [latest release](https://github.com/john-athan/imhof/releases/latest). Android 13 or later. It is not on F-Droid yet.

</div>

Named after Eduard Imhof, who painted the Swiss relief maps. His rules are the structure: light from the northwest, warm slopes and violet shadows, haze in the valleys, italics for water and peaks. The map follows the clock through four lights, and in a city the buildings cast the shadow they cast right now.

## What it does

- Map, terrain and aerial imagery, flat, in 3D and as a globe. Contour lines in the terrain view.
- The Moon: zoom out until it hangs beside the globe, in its phase of the day, and tap it. A photo map down to 100 m with the official names and the Apollo landing sites.
- Search, categories, place cards with opening hours, photos and departures.
- The snow line, as satellites last saw it: a line on the map, white above it.
- The weather of this quarter of an hour in the tilted view: rain, snow above the height where it melts, clouds at their forecast height with their shadows on the ground, and the wind that slants them.
- A hike or walk at a glance: one picture drawn from its data, and photos taken along the way.
- The weather on the elevation profile of a walk or ride, for the hour you get to each place: when you are in cloud, where snow turns to rain, how cold it is.
- Daylight on a hike, walk or ride: a warning when part of it lies before sunrise or after sunset, whether the Moon helps then, and when to leave instead; how long the sun reaches you over the mountains; the UV index, with a warning when it is high or snow adds to it.
- Routes by car, bike, foot and public transport with live delays; elevation profile; stops on the way.
- Hikes: say how long you want to walk, how sporty you are and how far you would drive, and it looks for the nicest ones from where you are. The level sets the pace and the hardest trail (T1 to T4); a hike with a harder one is dropped. Round trips, summits, huts, paths instead of tarmac, the weather, the snow and the daylight at that hour decide the order. It guides you to the car park, along the trail and back.
- Turn-by-turn guidance, also with the screen off. The voice is recorded, so no speech engine is needed.
- Keeps working when a service fails or there is no connection: search, categories, routes, rerouting and hikes then come from the map tiles on the phone. A region file makes the routes exact. The app says which it used.
- Offline areas, saved places, and links from other apps (`geo:`, `google.navigation:`, Google, Apple and OSM map links).
- GeoJSON export and import for starred places, arrival planning from a calendar link and regional transfer estimates via Anzeiger.

## How it is built

`app/` is the whole application: Svelte and MapLibre GL JS, built by Bun. `android/` is a WebView around it with the platform's location, sensors and media, and no libraries. There is no server: it talks straight to the open services in [`app/shared/sources.ts`](app/shared/sources.ts), and swapping one for your own instance is a change of one line there plus its host in the Content-Security-Policy of [`app/client/index.html`](app/client/index.html), which otherwise blocks it.

## Privacy

No account, no analytics, no ads, no Google services. Your position is read on the phone, to show you and to guide you. A route or a place lookup around you can send it to the relevant service. Android backup excludes saved places and history. You can explicitly export starred places. The table shows what each host receives.

| Host | Receives | For |
| --- | --- | --- |
| tiles.openfreemap.org | the map tiles of the area you look at | map |
| tiles.mapterhorn.com | terrain tiles of that area | relief, 3D, contour lines |
| wmtsod1.bayernwolke.de, tiles.maps.eox.at | image tiles of that area, when the layer is on | aerial and satellite layers |
| gibs.earthdata.nasa.gov (NASA) | the snow picture tiles of the region you look at, unless the snow line is off | snow line |
| astrogeo-ard.s3.us-west-2.amazonaws.com (USGS) | which pieces of the Moon picture you look at, only when you zoom in on the Moon | the Moon close up |
| api.open-meteo.com | a place you open and the lowest ground near it, unless the weather is off; 25 points across the area you look at and up to 12 along a route, unless the weather is off; up to 12 goals when you look for hikes | weather now and at the hour you start |
| photon.komoot.io | the search text; coordinates of a tapped place; up to three areas when you look for hikes | search, place lookup |
| nominatim.openstreetmap.org | the OSM id of a place; coordinates of a point you mark | place details, where a point is |
| valhalla1.openstreetmap.de (FOSSGIS) | start, end and mode of a route; for hikes your position, car parks, goals and the trails between them | routes, hikes |
| api.transitous.org | start and end of a trip, optional time, a stop | public transport, departures |
| xn--3n8h.kaleve.dev | boarding and destination stops and scheduled departure minute, only on tapping the Anzeiger link | regional trip reliability in the browser |
| wikidata.org, wikipedia.org, commons.wikimedia.org | the wikidata id or file name of a place; coordinates of a place you open; for a walk or hike up to eight points along it, rounded to about 100 m (Commons only) | texts, articles and photos nearby and along the way |

When a service does not answer, nothing goes to a replacement: the app only loads more map tiles of the area. What it learned about a place you opened (details, text) stays on the phone for the next time without a connection.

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

Sun and Moon are worked out on the phone, within three and five minutes of the times of the US Naval Observatory. The UV index comes from the forecast; without one it is estimated for a clear sky from the height of the sun. It does not add what height and snow do to it.

The weather is what the models of the national services say for the current quarter of an hour, not a radar picture: a small shower can be missing or a little off. Clouds are drawn where the models see at least half the sky covered at a height; against the reports of 35 airports on one morning half of the cloud bases were within 155 m, so fog in a single valley can be missed. Open-Meteo is free for non-commercial use.

Not possible with open data: live traffic, reviews, street-level imagery everywhere. Public transport and weather need a connection.

Without the search service Imhof reads places out of the map tiles: towns, summits, stops, shops, streets and car parks, in full near the middle of the map and only the large ones further away. Many house numbers are missing there. Without the route server and without a region file it joins the roads the map draws into a network. Compared with the exact network around Kochel and Munich, 120 walks came out with the same length (median 1.00) and nearly the same time (0.97 in the city, 0.99 in the Alps). Driving times are rougher, with medians from 0.79 in central Munich to 1.16 in the countryside, because tiles hold no speed limits, turn bans or lights. They hold no trail grades either, so a hike found this way says that its difficulty is unknown.

## Moving places to another phone

In Saved places choose Export places, then choose a private location. The GeoJSON file contains plain-text names, addresses and coordinates. It leaves out history, offline maps and shortcuts for home, work and parking. A place independently starred is included. On the other phone choose Import places. Inspect the preview and confirm. Existing entries win on a repeated ID or matching name and coordinates. Imhof accepts UTF-8 GeoJSON point collections with up to 5,000 places and 2 MiB. An invalid collection leaves the list unchanged. Keep a separate copy before switching phones.

For a move from Google Maps, unpack the export. Try a [Saved Places GeoJSON collection](https://github.com/purarue/google_takeout_parser/issues/20) or a [Google Saved CSV](https://developers.google.com/data-portability/schema-reference/save) with title and URL columns. Open one file at a time in Import places. The preview reads embedded points locally. It never follows links or uses the map centre as a pin. No ZIP or location history import. A Google entry with no position or a zero pair appears under unresolved places. Tap an entry to enter coordinates offline or explicitly send one search and the map area to Photon. Pick the right result, check the positions, then choose Add places. Back closes the lookup first. Unresolved rows are skipped when you confirm. Only the place name, address when available and position become part of the starred list. Retain the export for list membership, notes, tags, comments and other original details.

## Before travelling offline

The map and the route graph are separate downloads. Open **Offline maps**, zoom in on the area and save the view. Saving uses Photon to name the map from its centre. Oversize estimates need no tile downloads. The app can reuse tiles if you repeat an interrupted save. Pan to include the whole journey, including alternatives. A provider can have no data for part of the area.

Use **Check offline** before leaving. This reads the saved map and terrain tiles locally and reports missing, unreadable or truncated entries. It also shows how many tiles had no data at download time. It does not check the accuracy, freshness or contents of the provider's data. Reconnect and use **Download missing tiles** to retry gaps in the saved area. Run the check again.

Choose the matching `.imr` file for exact routing and trail grades. Put the phone in airplane mode, reopen the app, check both ends of a route and calculate it. Star your destinations first. Coordinates work locally. A map download alone finds places and routes too, with the limits described above, but holds no current transit data or weather.

## App links

A photo can open `geo:0,0?q=45.431,12.328%28Monet%29`. A shared, named pin skips recent searches and address and nearby detail requests, including on reopening a saved pin. You can opt into nearby details on the card. Online map tiles, weather layers and route requests can still reveal the area. The last map view and tile cache stay on the device. A star, home or work shortcut deliberately saves the place.

A calendar client can target `dev.kaleve.imhof` with `geo:0,0?q=<encoded address or latitude,longitude>&arrival=<Unix milliseconds>`. Pass only the destination and time. Imhof offers matching saved places or coordinates before an optional online address search. Pick one to plan a route. For **My location**, Imhof waits up to 12 seconds for a position from the last 30 seconds. If none arrives, enter a starting point or retry. A test drive never supplies this position. The handoff does not add the address to recent searches. The selected route estimates when to leave without a delay allowance. Transit includes the initial walk and uses an arrive-by request. Cancelled or late connections receive a warning.

For today's regional rides between Augsburg, Landshut and the Alps, tap the optional Anzeiger link to compare typical connections. It opens the connection finder in your browser with the boarding and destination stops and the planned departure minute in Berlin. Check the actual train, stop names, transfers and platform changes. Historic delays are an estimate and the results can cover different trains. Imhof treats a cancellation at either end of a transit leg in the [MOTIS data](https://github.com/motis-project/motis/blob/master/openapi.yaml) as a cancelled connection.

## Licence

MIT, see [LICENSE](LICENSE). Fonts, icons, the voice, npm packages, map data and services, with their licences, are in [THIRD_PARTY.md](THIRD_PARTY.md).
