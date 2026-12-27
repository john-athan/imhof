# imhof

- **Tests make no sound.** This Mac is in use. Headless Chrome gets `--mute-audio` and a stubbed `speechSynthesis` and
  `play()`; the emulator runs with `-no-window -no-audio`. Check recordings by transcribing the files (`whisper-cli`).
- **The voice is Kokoro** (af_heart, English, as in peppermint), recorded ahead by `app/tools/voice.ts`. Never the
  platform's speech engine. A new line goes into `app/shared/voice.ts`, then run the tool: it records only what is missing.
- Everything painted is in `app/client/map/style.ts` and `app/shared/light.ts`. Judge it in screenshots at phone size, in
  all four lights, flat and tilted. The relief light stays in the northwest and anchored to the map.
- `app/shared/` has no DOM and is what the tests cover. `app/client/map/controller.ts` is the only file that touches the map of the Earth.
- The snow line is `app/shared/snow.ts` (the estimate) and `app/client/map/snow.ts` (the pictures). NASA paints cloud and bare ground both transparent; only the palette tells them apart.
- The weather is `app/shared/weather.ts` (what the answer means) and `app/client/map/sky.ts` (what falls, all on the graphics
  chip). Drops have their own height above the sea: tied to the terrain they jumped when it loaded. Judge motion by reading
  positions back (transform feedback on `gl_Position`, drops with w < 0 are behind the camera), never by screenshots.
- Clouds are discs at the forecast's own heights above the sea (`decks` in `weather.ts`), never at a height that merely looks good:
  people plan hikes with them. Their shade on the ground is drawn over MapLibre's terrain triangles, which `sky.ts` takes from
  inside the library (`shade`); after a MapLibre update look at a tilted view with clouds. The weather along a route is
  `app/shared/ahead.ts`; `A.now()` is the hour the whole map shows, sun and weather alike.
- What a card says about any point is `app/shared/point.ts`, gathered in `app/client/lib/around.svelte.ts`; each part comes alone
  and one that fails is left out. Photos come from the Commons search with `filemime:image/jpeg`: its plain geosearch returns mostly
  aerial survey sheets in the mountains. Test runs use up Open-Meteo's allowance per minute: a missing forecast may be a 429.
- The picture of a walk is `app/shared/picture.ts` (SVG as text, no DOM), shown by `WayPicture.svelte`. It draws only what the data says, clouds at their
  real heights; no scenery for looks. Labels go through `chip`, which finds a free place. Photos along a way are `photosAlong` in `point.ts`: one question
  after the other, points rounded to 100 m.
- The Moon is a second map (`app/client/map/moon.ts`, style in `style.ts`) that lives only while it is open. The app carries tiles to zoom 3 and
  the names (`bun tools/moon.ts <work folder>` makes `app/vendor/moon`); finer ones are cut from one large GeoTIFF at the USGS by range
  requests (`app/shared/cog.ts`, `moon.ts`). A change to `MOON_TONE` needs the tool run again, or the two no longer match.
- Webcams are linked, never shown: foto-webcam.eu and others forbid copies of their pictures and welcome links. The list is
  `app/vendor/webcams.json`; before a release run `bun tools/webcams.ts` from `app/`. The app itself never asks Overpass, whose public server is not for apps.
- Move the camera with `offset`, never with `padding`: MapLibre keeps padding and adds the next one to it.
- A tile source, API or image host needs its entry in `sources.ts` and in the CSP of `app/client/index.html`.
- Hikes are `app/shared/hike.ts` (levels, goals, pairing, the score) and `app/client/lib/hike.ts` (the search, one question a second to
  Valhalla, one in a second and a half to Photon). Never harder than asked: the limit goes to the server, the answer is checked again with
  `/trace_attributes`, and rerouting keeps it. The matrix takes 100 pairs at most, isochrones 60 minutes. Photon shuts an address
  out for an hour or more after a burst, the ordinary search with it (2026-12-26): test against recorded answers, not the service.
- Sun, Moon and UV on a way are `app/shared/daylight.ts` (tests hold it to times of the US Naval Observatory), their words `app/client/lib/daylight.ts`.
  They need no net and must stay that way: `lookAhead` sets `s.day` before it asks for the forecast. Only walks and rides warn of the dark.
- The router is `app/shared/router/` (no DOM). A change to its costs or turns gets a run of `tools/graph/referee.ts`; the
  answers are kept in `router-data/referee.json`, so only changed routes ask the server. Never ask it faster than that.
- **Nobody but `app/client/lib/fallback.ts` and `routing.ts` decides who answers**: the service, then the region file, then the map tiles.
  New code asks them, never Photon or Valhalla directly. A service that failed rests for a minute. Places out of tiles are
  `shared/atlas.ts`, roads out of tiles `shared/router/weave.ts` (knots the drawn lines together, guesses towns from the density of
  corners), both in the router worker. After a change to `weave.ts` compare with a region file. The tiles hold no trail grade, and steepness
  does not give it away, so such a hike has `sac: null` and the panel warns. Try it with the hosts refused, not only with the net off.
- A change to `format.ts` or `tags.ts` makes every region file stale: new `MAGIC`, new build.
- **Words live in `app/shared/i18n.ts`** (English default, German when the system language is German, `t(key, {blank})`). No German or English literal in a component. Both columns need the same `{blanks}`; a test checks it. The voice is English only: Kokoro has no German voice. User agent is built in `MainActivity.userAgent`: app name, version and the project URL, never a person.
