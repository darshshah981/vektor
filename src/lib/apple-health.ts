import { Unzip, UnzipInflate } from "fflate";
import { blank, iso } from "./demo-data";
import type { Health } from "./types";

export async function parseHealth(
  file: File,
  progress: (n: number) => void = () => {},
) {
  const h = blank(),
    decoder = new TextDecoder();
  let tail = "",
    bytes = 0,
    found = false;
  const counts: Record<string, number> = {};
  function average(
    key: "hrvDaily" | "rhrDaily" | "respDaily",
    date: string,
    n: number,
  ) {
    const id = key + date,
      c = (counts[id] = (counts[id] || 0) + 1);
    h[key][date] = ((h[key][date] || 0) * (c - 1) + n) / c;
  }
  function consume(chunk: Uint8Array) {
    const xml = tail + decoder.decode(chunk, { stream: true });
    let pos = 0;
    for (const match of xml.matchAll(/<Record\s[^>]*>/g)) {
      const row = match[0];
      pos = match.index! + row.length;
      const get = (k: string) =>
        new RegExp("\\s" + k + '="([^"]*)"').exec(row)?.[1] || "";
      const type = get("type").replace(
        /^HK(Quantity|Category)TypeIdentifier/,
        "",
      );
      if (
        ![
          "HeartRate",
          "HeartRateVariabilitySDNN",
          "RestingHeartRate",
          "SleepAnalysis",
          "ActiveEnergyBurned",
          "RespiratoryRate",
        ].includes(type)
      )
        continue;
      const parse = (s: string) =>
        Date.parse(s.replace(" ", "T").replace(/ ([+-]\d\d)(\d\d)$/, "$1:$2"));
      const t = parse(get("startDate")),
        v = get("value"),
        n = Number(v);
      if (!Number.isFinite(t)) continue;
      const d = iso(t);
      if (type === "SleepAnalysis" && v.includes("Asleep")) {
        const end = parse(get("endDate"));
        if (!(end > t)) continue;
        const date = iso(end + 12 * 3600000),
          stage = v.split("Asleep")[1] || "Other",
          hours = (end - t) / 3600000;
        const stages = (h.stages[date] ??= {});
        stages[stage] = (stages[stage] || 0) + hours;
        h.sleepDaily[date] = (h.sleepDaily[date] || 0) + hours;
      }
      if (!Number.isFinite(n) || n <= 0) continue;
      if (type === "HeartRate") h.hrSamples.push({ time: t, bpm: n });
      if (type === "HeartRateVariabilitySDNN") average("hrvDaily", d, n);
      if (type === "RestingHeartRate") average("rhrDaily", d, n);
      if (type === "RespiratoryRate") average("respDaily", d, n);
      if (type === "ActiveEnergyBurned")
        h.energyDaily[d] = (h.energyDaily[d] || 0) + n;
    }
    tail = xml.slice(Math.max(pos, xml.length - 16384));
  }
  const zip = /\.zip$/i.test(file.name)
    ? new Unzip((entry) => {
        if (found || !/(^|\/)export\.xml$/i.test(entry.name)) return;
        found = true;
        entry.ondata = (err, data) => {
          if (err) throw err;
          consume(data);
        };
        entry.start();
      })
    : null;
  zip?.register(UnzipInflate);
  const reader = file.stream().getReader();
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (zip) zip.push(value);
    else consume(value);
    bytes += value.length;
    progress(Math.round((100 * bytes) / file.size));
  }
  zip?.push(new Uint8Array(), true);
  if (!Object.values(h).some((v) => Object.keys(v).length))
    throw Error("No supported records found in export.xml");
  h.hrSamples.sort((a, b) => a.time - b.time);
  return h;
}

export function shortcut(value: Partial<Health>) {
  const h = blank();
  for (const key of [
    "sleepDaily",
    "hrvDaily",
    "rhrDaily",
    "energyDaily",
    "respDaily",
  ] as const)
    for (const [d, n] of Object.entries(value[key] || {}))
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(n)) h[key][d] = n;
  if (Array.isArray(value.hrSamples))
    h.hrSamples = value.hrSamples
      .filter((s) => s && Number.isFinite(s.time) && Number.isFinite(s.bpm))
      .sort((a, b) => a.time - b.time);
  return h;
}
