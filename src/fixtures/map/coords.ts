// Bundled coordinates for the fictional sample clinicians in src/fixtures/providers.ts, so the map works offline.
// The clinicians are invented; the street addresses are ordinary Denver-area streets, and these points are what
// the US Census batch geocoder returns for them (rounded to 5 decimals, about 1 m).
import type { LatLng } from "../../domain/map/geo";

export const FIXTURE_COORDS: Record<string, LatLng> = {
  "9000000011": { lat: 39.74751, lng: -104.9995 }, // 1420 Larimer St, Denver
  "9000000012": { lat: 39.74322, lng: -104.98455 }, // 220 E 17th Ave, Denver
  "9000000013": { lat: 39.76031, lng: -105.02531 }, // 3001 Federal Blvd, Denver
  "9000000014": { lat: 39.6095, lng: -104.89827 }, // 7800 E Orchard Rd, Greenwood Village
  "9000000015": { lat: 39.72341, lng: -104.98509 }, // 455 Sherman St, Denver
  "9000000016": { lat: 39.68639, lng: -104.93939 }, // 1660 S Albion St, Denver
  "9000000017": { lat: 39.69929, lng: -104.93402 }, // 950 S Cherry St, Denver
  "9000000018": { lat: 39.74135, lng: -104.83691 }, // 13123 E 16th Ave, Aurora
  "9000000019": { lat: 39.71123, lng: -105.01724 }, // 2525 W Alameda Ave, Denver
  "9000000020": { lat: 40.01731, lng: -105.28251 }, // 1000 Pearl St, Boulder
  "9000000021": { lat: 39.62397, lng: -104.89334 }, // 8200 E Belleview Ave, Englewood
  "9000000022": { lat: 39.73098, lng: -104.93509 }, // 4500 E 9th Ave, Denver
};

/** Census ZCTA internal points for ZIP codes around the sample hunt, for "distance from my ZIP" in demo mode. */
export const FIXTURE_ZIPS: Record<string, LatLng> = {
  "80202": { lat: 39.75153, lng: -104.99767 },
  "80203": { lat: 39.73142, lng: -104.98276 },
  "80045": { lat: 39.74666, lng: -104.83722 },
  "80111": { lat: 39.612, lng: -104.88279 },
  "80220": { lat: 39.73378, lng: -104.91647 },
  "80222": { lat: 39.67131, lng: -104.92823 },
  "80302": { lat: 40.02506, lng: -105.34866 },
};
