import fs from "fs/promises";
import { DEFAULTS } from "./config.js";
import { sleep, jitter, escOverpass, keyOf, loadJSON, toCSV } from "./utils.js";

async function overpassCenter(OVERPASS_URL, ilce, il) {
  const q = `
[out:json][timeout:25];
area["name"~"(?i)^${escOverpass(il)}$"]["boundary"="administrative"]["admin_level"="4"]->.a;
(
  rel(area.a)["boundary"="administrative"]["name"~"(?i)^${escOverpass(ilce)}$"]["admin_level"~"6|7|8"];
  way(area.a)["place"~"city|town|suburb|neighbourhood|quarter"]["name"~"(?i)^${escOverpass(ilce)}$"];
  node(area.a)["place"~"city|town|suburb|neighbourhood|quarter"]["name"~"(?i)^${escOverpass(ilce)}$"];
);
out center 1;`.trim();

  const resp = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: q
  });
  if (!resp.ok) throw new Error(`Overpass HTTP ${resp.status}`);
  const data = await resp.json();
  const e = (data.elements || [])[0];
  if (!e) return null;

  if (e.center) return { lat: e.center.lat, lon: e.center.lon, osm_id: e.id, osm_type: e.type, via: "overpass-center" };
  if (typeof e.lat === "number" && typeof e.lon === "number")
    return { lat: e.lat, lon: e.lon, osm_id: e.id, osm_type: e.type, via: "overpass-node" };
  return null;
}

async function nominatimGeocode(NOMINATIM_URL, UA, q) {
  const url = `${NOMINATIM_URL}?format=json&limit=1&addressdetails=1&q=${encodeURIComponent(q)}`;
  const resp = await fetch(url, { headers: { "User-Agent": UA }});
  if (!resp.ok) throw new Error(`Nominatim HTTP ${resp.status}`);
  const arr = await resp.json();
  if (!arr.length) return null;
  const { lat, lon, display_name, osm_type, osm_id } = arr[0];
  return { lat: +lat, lon: +lon, display_name, osm_type, osm_id, via: "nominatim" };
}

async function geocodeOne(ctx, row) {
  const ilce = row.ilce_adi.trim();
  const il   = row.sehir_adi.trim();

  if (ilce.toUpperCase("tr-TR") === "MERKEZ") {
    const viaOP  = await overpassCenter(ctx.OVERPASS_URL, il, il).catch(() => null);
    if (viaOP) return { ...viaOP, display_name: `${il} (İl Merkezi)` };

    const viaNom = await nominatimGeocode(ctx.NOMINATIM_URL, ctx.UA, `${il}, Türkiye`).catch(() => null);
    if (viaNom) return viaNom;

    return null;
  }

  const viaOP  = await overpassCenter(ctx.OVERPASS_URL, ilce, il).catch(() => null);
  if (viaOP) return viaOP;

  const viaNom = await nominatimGeocode(ctx.NOMINATIM_URL, ctx.UA, `${ilce}, ${il}, Türkiye`).catch(() => null);
  if (viaNom) return viaNom;

  return null;
}

export async function run(opts = {}) {
  const NOMINATIM_URL = opts.nominatim || DEFAULTS.NOMINATIM_URL;
  const OVERPASS_URL  = opts.overpass  || DEFAULTS.OVERPASS_URL;
  const UA            = opts.ua        || DEFAULTS.UA;
  const RATE_MIN      = opts.rateMin   || DEFAULTS.RATE_MIN_MS;
  const RATE_MAX      = opts.rateMax   || DEFAULTS.RATE_MAX_MS;

  const inFile   = opts.inFile   || "data/districts.json";
  const cacheFile= opts.cacheFile|| ".cache/geocode_cache.json";
  const outBase  = opts.outBase  || "dist/districts_with_coords";
  const outJSON  = `${outBase}.json`;
  const outCSV   = `${outBase}.csv`;

  const list = await loadJSON(inFile, []);
  if (!Array.isArray(list) || !list.length) {
    console.error("districts.json okunamadı ya da boş.");
    throw new Error("Giriş listesiz/boş");
  }

  await fs.mkdir(".cache", { recursive: true });
  await fs.mkdir("dist", { recursive: true });

  const cache = (await loadJSON(cacheFile, {})) || {};
  const out = [];
  const ctx = { NOMINATIM_URL, OVERPASS_URL, UA };

  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    const k = keyOf(row);

    if (cache[k]) {
      out.push({ ...row, ...cache[k] });
      process.stdout.write(`[\u2713] CACHE  ${row.ilce_adi} / ${row.sehir_adi}\n`);
      continue;
    }

    process.stdout.write(`[ ] FETCH  ${row.ilce_adi} / ${row.sehir_adi} ... `);
    const geo = await geocodeOne(ctx, row);

    if (!geo) {
      console.log("BULUNAMADI");
      cache[k] = { lat: null, lon: null, via: "not-found" };
      out.push({ ...row, ...cache[k] });
    } else {
      console.log(`${geo.lat.toFixed(5)},${geo.lon.toFixed(5)}  (${geo.via})`);
      cache[k] = geo;
      out.push({ ...row, ...geo });
    }

    await fs.writeFile(cacheFile, JSON.stringify(cache, null, 2), "utf8");
    await sleep(jitter(RATE_MIN, RATE_MAX));
  }

  await fs.writeFile(outJSON, JSON.stringify(out, null, 2), "utf8");

  if (out.length) {
    const csvRows = out.map(r => ({
      ilce_id: r.ilce_id,
      ilce_adi: r.ilce_adi,
      sehir_id: r.sehir_id,
      sehir_adi: r.sehir_adi,
      lat: r.lat,
      lon: r.lon,
      via: r.via,
      osm_type: r.osm_type || "",
      osm_id: r.osm_id || "",
      display_name: r.display_name || ""
    }));
    await fs.writeFile(outCSV, toCSV(csvRows), "utf8");
  }

  console.log(`\nTamamlandı:\n - ${outJSON}\n - ${outCSV}\n - cache: ${cacheFile}`);
}
