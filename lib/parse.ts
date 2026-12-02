import type { LogEntry } from "./types";

const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

// nginx/apache combined (referrer + UA optional → also matches "common")
const CLF =
  /^(\S+) \S+ \S+ \[(\d{2})\/(\w{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-]\d{4})\] "(\S+) (.*?) (?:HTTP\/[\d.]+)?" ?(\d{3}) (\d+|-)(?: "([^"]*)" "([^"]*)")?/;

function clfToMs(d: string, mon: string, y: string, h: string, mi: string, s: string, tz: string) {
  const sign = tz[0] === "-" ? -1 : 1;
  const off = sign * (Number(tz.slice(1, 3)) * 60 + Number(tz.slice(3, 5)));
  return Date.UTC(Number(y), MONTHS[mon] ?? 0, Number(d), Number(h), Number(mi), Number(s)) - off * 60_000;
}

/** minimal CSV splitter that respects double quotes */
function splitCsv(line: string) {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (c === "," && !q) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out;
}

/**
 * Parses nginx/apache combined or common log format, plus the CSV export used
 * by the original LogDefend (header: client,datetime,method,request,status,size,referer,user_agent,…).
 */
export function parseLogs(text: string): { entries: LogEntry[]; errors: number } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length);
  const entries: LogEntry[] = [];
  let errors = 0;

  const csv = lines[0]?.toLowerCase().startsWith("client,datetime");
  if (csv) {
    const header = splitCsv(lines[0].toLowerCase());
    const col = (n: string) => header.indexOf(n);
    const [ci, di, mi, ri, si, zi, fi, ui] = ["client", "datetime", "method", "request", "status", "size", "referer", "user_agent"].map(col);
    for (let i = 1; i < lines.length; i++) {
      const f = splitCsv(lines[i]);
      const time = Date.parse(f[di]?.replace(" ", "T") ?? "");
      if (!f[ci] || Number.isNaN(time)) {
        errors++;
        continue;
      }
      entries.push({
        id: entries.length,
        ip: f[ci],
        time,
        method: (f[mi] || "GET").toUpperCase(),
        path: f[ri] || "/",
        status: Number(f[si]) || 0,
        size: Number(f[zi]) || 0,
        referrer: f[fi] || "-",
        ua: f[ui] || "-",
        raw: lines[i],
      });
    }
    return { entries, errors };
  }

  for (const l of lines) {
    const m = CLF.exec(l);
    if (!m) {
      errors++;
      continue;
    }
    entries.push({
      id: entries.length,
      ip: m[1],
      time: clfToMs(m[2], m[3], m[4], m[5], m[6], m[7], m[8]),
      method: m[9].toUpperCase(),
      path: m[10] || "/",
      status: Number(m[11]),
      size: m[12] === "-" ? 0 : Number(m[12]),
      referrer: m[13] ?? "-",
      ua: m[14] ?? "-",
      raw: l,
    });
  }
  return { entries, errors };
}
