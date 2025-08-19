const email = "example@example.com";

export const DEFAULTS = {
  NOMINATIM_URL: process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org/search",
  OVERPASS_URL:  process.env.OVERPASS_URL  || "https://overpass-api.de/api/interpreter",
  UA:            process.env.UA            || `tr-geojson-builder/1.0 (contact: ${email})`,
  RATE_MIN_MS:   process.env.RATE_MIN_MS   ? +process.env.RATE_MIN_MS : 1100,
  RATE_MAX_MS:   process.env.RATE_MAX_MS   ? +process.env.RATE_MAX_MS : 1600
};
