# Requirements: Haunted map

## Introduction
A map of the clinicians in a hunt (and of search results), drawn like an old cartographer's chart at night. Every listing wears its costume as a map marker, so the user can see at a glance where the ghosts cluster. The map is an enhancement: the same information is always available as a plain text list.

Addresses are geocoded with the free US Census batch geocoder. It sends no CORS headers, so the browser calls a small Vercel proxy at `/api/geocode`. Map tiles come from OpenFreeMap (no key).

## Glossary
- **Marker kind:** the costume a listing wears on the map: `ghost`, `phantom`, `imposter`, `alive` or `keyhole` (uncalled and still haunting).
- **Cluster:** markers drawn so close together on screen that they are shown as one tally button.
- **Origin:** an optional reference point (a ZIP centroid or the device location) used to sort the list by distance.
- **Demo mode:** offline mode. The fictional sample clinicians use bundled coordinates.

## Requirement 1: Geocoding proxy
**User story:** As a user, I want my listings placed on a map, so that I can see where the reachable clinicians are.

### Acceptance criteria
1. WHEN the client sends `POST /api/geocode` with JSON `{ "addresses": [{ id, line1, city, state, zip }] }` THEN the proxy SHALL forward them to the Census batch geocoder as a multipart form with an `addressFile` CSV (`id,street,city,state,zip`) and `benchmark=Public_AR_Current`.
2. The proxy SHALL accept at most 50 addresses per request, and IF there are more, or none, THEN it SHALL return HTTP 400 `BAD_INPUT` without calling upstream.
3. IF an address field is missing, too long, has an invalid id, an invalid state code or an invalid ZIP THEN the proxy SHALL return HTTP 400 `BAD_INPUT` without calling upstream.
4. WHEN the client sends `{ "zip": "80203" }` THEN the proxy SHALL return the ZIP's Census ZCTA centroid.
5. The proxy SHALL respond `{ "results": [{ id, lat, lng, matched }] }` with exactly one result per requested id; unmatched ids SHALL have `matched: false` and null coordinates.
6. IF upstream takes longer than 15 seconds THEN the proxy SHALL return HTTP 504 `UPSTREAM_TIMEOUT`; IF upstream fails THEN HTTP 502 `UPSTREAM_ERROR`.
7. The proxy SHALL NOT log addresses or ZIP codes, and SHALL send `Cache-Control: no-store`.
8. IF the method is not POST THEN the proxy SHALL return HTTP 405.

## Requirement 2: CSV and parsing
**User story:** As a developer, I want the CSV exchange with the Census to be exact, so that an address with a comma or a quote can't break the batch.

### Acceptance criteria
1. The system SHALL quote every CSV field, double any embedded quote and strip line breaks, so that a row always parses back into the same fields.
2. WHEN the Census CSV is parsed THEN the system SHALL read `"id","input","Match","Exact","matched address","lng,lat",…` rows and return coordinates only for `Match` rows with finite, in-range coordinates.
3. IF the Census response is malformed (any text) THEN parsing SHALL NOT throw.

## Requirement 3: The map
**User story:** As a user, I want a map in the app's costume language, so that it feels part of the same haunted ledger.

### Acceptance criteria
1. The map library SHALL load only when a map is shown (dynamic import), so the main bundle does not grow.
2. The map SHALL use the OpenFreeMap dark style, restyled at runtime to the app palette: night `#14110F` land, sepia and iron roads, parchment labels.
3. The map SHALL show the attribution "OpenFreeMap © OpenMapTiles © OpenStreetMap contributors".
4. Each listing SHALL be drawn with a themed SVG marker for its status: a pale dashed ghost with a double exposure (Ghost), a slate mist cloud (Phantom), a crimson mask (Imposter), a lit candle with a warm glow (Alive), a grey keyhole pin (Not called yet and Still haunting).
5. IF the tiles cannot load (offline) THEN the map SHALL still draw the markers on a plain night background.
6. IF the map cannot start (no WebGL) THEN the system SHALL say so and keep the list.

## Requirement 4: Interaction and accessibility
**User story:** As a keyboard or screen-reader user, I want the map to be optional and operable, so that I never depend on seeing it.

### Acceptance criteria
1. Each marker SHALL be a focusable button with the accessible name "Name, Status".
2. WHEN a marker is activated (click, Enter or Space) THEN a popup SHALL open with the provider summary, its status meaning and a link to its hunt card; focus SHALL move into the popup, and Escape SHALL close it and return focus to the marker.
3. WHEN markers overlap on screen THEN they SHALL be grouped into a cluster that shows a mini tally (for example 👻3 🕯1) and has an accessible name listing the counts; activating it SHALL zoom in on its members.
4. The map SHALL show a legend of every marker kind, with text labels.
5. A text list of every listing SHALL stay available next to the map, and the page SHALL tell screen-reader users that the map is a visual extra and that the list has the same information.
6. WHILE the user prefers reduced motion the map SHALL jump instead of animating (no flyTo or easeTo).
7. Markers that are off screen SHALL NOT be in the tab order.

## Requirement 5: Distance from me
**User story:** As a user, I want to sort listings by distance from my ZIP, so that I can call the nearest ones first.

### Acceptance criteria
1. WHEN the user enters a 5-digit ZIP and asks to sort THEN the system SHALL geocode the ZIP through the proxy and sort the list by great-circle distance, showing the distance in miles.
2. The system SHALL use the browser's geolocation only after the user explicitly asks for it, and SHALL NOT send the device location anywhere or store it.
3. Listings without coordinates SHALL be listed last, in their original order.

## Requirement 6: Coordinate cache and demo mode
**User story:** As a judge, I want the map to work offline, so that the sample hunt shows the map without a network.

### Acceptance criteria
1. The system SHALL cache coordinates in a persisted store keyed by NPI, and SHALL re-geocode a listing only when its address changes.
2. WHEN a listing is one of the fictional sample clinicians THEN the system SHALL use bundled fixture coordinates and SHALL NOT call the proxy.
3. WHILE demo mode is on THE system SHALL NOT call the proxy for listings, and SHALL use bundled ZIP centroids for the demo ZIP codes.
4. Listings that could not be placed SHALL be marked "Not on the map" in the list, with the reason.
