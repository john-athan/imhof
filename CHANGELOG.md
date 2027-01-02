# Changelog

All notable changes to this project are documented here. Format loosely follows
[Keep a Changelog](https://keepachangelog.com/). The short per-release notes
that F-Droid shows live in `fastlane/metadata/android/en-US/changelogs/`.

## [Unreleased]

## [0.11] - 2027-01-02

### Fixed
- Without a connection, a route or hike search could stop with "no such network" after several others
- A saved region file could be overlooked when two things asked for it at once
- When the terrain heights cannot be loaded, the app says so instead of showing a raw error or claiming that no hike fits

## [0.10] - 2026-12-27

### Added
- Photos taken along a hike or walk, in the order you pass them: on the map and as a strip in the preview, from Wikimedia Commons

### Changed
- The preview of a hike or walk is a picture drawn from its data: the climb, clouds at their real heights, rain and snow, the light of the hour, sun and Moon, wind, trail grade and surface, with the numbers in place. The tables are still there under All the numbers

## [0.9] - 2026-12-26

### Added
- A warning when a hike, walk or ride runs before sunrise or after sunset: how long you are without sun, whether the Moon helps, and when to leave to arrive in daylight. It works without a connection, and a finish shortly before sunset is pointed out as well
- Sun, Moon and UV index among the conditions on the way, with the time the sun reaches you over the mountains, and a warning when the UV index is high or snow makes it stronger. Without a forecast the UV index is the one of a clear sky

### Changed
- Hikes that end in the dark rank lower, and the list says how long you would walk without sun
- The suggested start of a hike waits for sunrise, and a long hike starts earlier than eight when it would otherwise end in the dark

## [0.8] - 2026-12-26

### Added
- Search, categories, routes, rerouting and hike planning keep working without a connection or when a service does not answer. They use the map on the phone, and the app says so and what is missing
- Details of places you opened before are there without a connection

### Fixed
- When the search service was unavailable, looking for hikes failed. It now finds goals and car parks on the map
- A failed service is left alone for a minute instead of being asked again with every letter

## [0.7] - 2026-12-26

### Added
- Plan a hike: enter the time on foot, how sporty you are and the longest drive one way. Imhof looks for summits, huts and views in reach, works out real trails within your level (T1 to T4) and ranks them by round trip, paths, weather and snow. It guides you to the car park, along the hike and back, and warns of nightfall and deep snow

### Fixed
- Directions from the route server came in German when the app was in English

## [0.6] - 2026-12-26

### Added
- The Moon hangs beside the globe when you zoom out, in its current phase. Tap it to explore it: a photo map down to 100 m with names and the Apollo landing sites. The overview works offline, close-ups need a connection

## [0.5] - 2026-12-25

### Added
- Export saved places to GeoJSON. Preview lists from Google Takeout, resolve missing locations and skip duplicates on import.
- Plan a trip for an appointment, check when to leave and open regional transfer estimates in Anzeiger. Confirm a shared destination before looking it up.
- Check saved map areas for missing tiles and repair them. Trip planning now waits for a current location after a preview or an old GPS reading.
- Snow line: drawn on the map with its height, white ground above it; the snowflake on the map turns it off
- Live weather in the tilted view: rain, snow above the height where it melts, clouds and wind; the button above the snowflake turns it off
- Clouds at the heights of the forecast, so a mountain rises through them where it does outside. They shade the ground from where the sun stands, and under a closed sky buildings cast no shadow
- A place or a marked point shows what is known about it: height and steepness, weather, clouds, wind and snow at that height, when the sun gets there over the mountains, the ground, the next days and articles nearby
- Photos from Wikimedia Commons around it, as thumbnails on the map where they were taken and as a strip on the card; a tap opens them in full with author and licence
- Webcams near a place on the map, with the way they look; a tap opens the picture on the page of its operator. The list of about 10,000 comes from OpenStreetMap and ships with the app
- The conditions on a route, on foot, by bike, car or public transport, from least to most: temperature, height, rain, snow, clouds and fog, visibility and wind, each for the hour you get there. In short under the current weather, in full in the panel
- The weather on the elevation profile of a walk or ride: clouds, the height where snow turns to rain, temperature and hour, for now or a start up to two weeks ahead. The map shows the weather and the light of that hour

## [0.4] - 2026-12-05

First release.

### Added
- Relief map in the manner of Eduard Imhof, with terrain, aerial imagery, 3D, a globe, contour lines and four lights that follow the clock
- Search, categories and place cards with opening hours, photos and departures
- Routes by car, bike, foot and public transport, hosted by FOSSGIS Valhalla and Transitous, with an own router on the phone as the offline fallback inside a saved region
- Turn-by-turn guidance with a recorded voice, also with the screen off
- Offline map areas and saved places
- Links from other apps (geo:, Google, Apple and OpenStreetMap map links)
- English and German interface
