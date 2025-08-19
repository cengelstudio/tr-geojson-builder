import fs from "fs/promises";

export const sleep  = (ms) => new Promise(r => setTimeout(r, ms));
export const jitter = (min=1100, max=1600) => Math.floor(Math.random()*(max-min)+min);

export const escRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const escOverpass = (s) => escRx(s);

export const keyOf = (d) => `${d.ilce_adi}|${d.sehir_adi}`;

export async function loadJSON(path, fallback = null) {
  try { return JSON.parse(await fs.readFile(path, "utf8")); }
  catch { return fallback; }
}

export function toCSV(rows) {
  const headers = Object.keys(rows[0] || {});
  const esc = (v) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s;
  };
  return [headers.join(","), ...rows.map(r => headers.map(h => esc(r[h])).join(","))].join("\n");
}
