// First-visit region suggestion from the browser's time zone. Pure: the caller passes the zone in.
// This is only ever a dismissible suggestion. The app never switches region by itself, and the zone is never sent anywhere.
import type { RegionId } from "./ids";

const INDIA = new Set(["Asia/Kolkata", "Asia/Calcutta"]);
const SINGAPORE = new Set(["Asia/Singapore", "Singapore"]);

const CANADA = new Set([
  "America/St_Johns", "America/Halifax", "America/Glace_Bay", "America/Moncton", "America/Goose_Bay", "America/Blanc-Sablon",
  "America/Toronto", "America/Montreal", "America/Nipigon", "America/Thunder_Bay", "America/Iqaluit", "America/Pangnirtung",
  "America/Atikokan", "America/Winnipeg", "America/Rainy_River", "America/Resolute", "America/Rankin_Inlet", "America/Regina",
  "America/Swift_Current", "America/Edmonton", "America/Cambridge_Bay", "America/Yellowknife", "America/Inuvik",
  "America/Creston", "America/Dawson_Creek", "America/Fort_Nelson", "America/Whitehorse", "America/Dawson", "America/Vancouver",
  "Canada/Atlantic", "Canada/Central", "Canada/Eastern", "Canada/Mountain", "Canada/Newfoundland", "Canada/Pacific",
  "Canada/Saskatchewan", "Canada/Yukon",
]);

const US = new Set([
  "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Phoenix", "America/Anchorage",
  "America/Adak", "America/Boise", "America/Detroit", "America/Juneau", "America/Sitka", "America/Metlakatla", "America/Yakutat",
  "America/Nome", "America/Menominee", "America/Puerto_Rico", "America/St_Thomas", "America/Fort_Wayne", "America/Indianapolis",
  "America/Louisville", "America/Knox_IN", "America/Shiprock", "Pacific/Honolulu", "Pacific/Guam", "Pacific/Saipan",
  "Pacific/Pago_Pago", "Pacific/Midway", "Pacific/Wake", "Navajo", "EST5EDT", "CST6CDT", "MST7MDT", "PST8PDT",
]);
const US_PREFIXES = ["America/Indiana/", "America/Kentucky/", "America/North_Dakota/", "US/"];

/** True for zones that tell us nothing about where someone is (UTC, Etc/*, GMT, empty). */
const isNeutral = (tz: string) => tz === "" || tz === "UTC" || tz === "GMT" || tz === "Universal" || tz === "Zulu" || tz.startsWith("Etc/");

/**
 * The region to suggest for a time zone, or null for no suggestion. Never suggests "US", because the US is the
 * default. Known zones outside the four configured regions suggest "OTHER".
 */
export function suggestRegionForTimeZone(tz: unknown): Exclude<RegionId, "US"> | null {
  if (typeof tz !== "string") return null;
  const z = tz.trim();
  if (isNeutral(z) || !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/.test(z)) return null;
  if (US.has(z) || US_PREFIXES.some((p) => z.startsWith(p))) return null;
  if (INDIA.has(z)) return "IN";
  if (SINGAPORE.has(z)) return "SG";
  if (CANADA.has(z)) return "CA";
  return "OTHER";
}
