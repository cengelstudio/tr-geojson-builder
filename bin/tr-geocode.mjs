#!/usr/bin/env node
import { parseArgs } from "node:util";
import { run } from "../src/geocode.js";

const { values } = parseArgs({
  options: {
    in:        { type: "string", short: "i" },
    out:       { type: "string", short: "o" },   // -o dist/districts  => JSON: dist/districts.json, CSV: dist/districts.csv
    cache:     { type: "string" },
    ua:        { type: "string" },
    rateMin:   { type: "string" },
    rateMax:   { type: "string" },
    nominatim: { type: "string" },
    overpass:  { type: "string" }
  }
});

(async () => {
  try {
    await run({
      inFile:    values.in ?? "data/districts.json",
      outBase:   values.out ?? "dist/districts_with_coords",
      cacheFile: values.cache ?? ".cache/geocode_cache.json",
      ua:        values.ua,
      rateMin:   values.rateMin ? +values.rateMin : undefined,
      rateMax:   values.rateMax ? +values.rateMax : undefined,
      nominatim: values.nominatim,
      overpass:  values.overpass
    });
  } catch (e) {
    console.error("Hata:", e?.message || e);
    process.exit(1);
  }
})();
