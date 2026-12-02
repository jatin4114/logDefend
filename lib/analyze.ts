import { isolationForest } from "./iforest";
import { parseLogs } from "./parse";
import { detectThreats, worst } from "./rules";
import type { Analysis, FeatureName, LogEntry, ScoredEntry, ThreatTag } from "./types";

export const FEATURES: { name: FeatureName; label: string }[] = [
  { name: "status", label: "Status class" },
  { name: "size", label: "Response size" },
  { name: "pathLength", label: "URL length" },
  { name: "specialChars", label: "Special characters in URL" },
  { name: "queryParams", label: "Query parameters" },
  { name: "ipRate", label: "Requests/min from this IP" },
  { name: "ipErrorRatio", label: "Error ratio for this IP" },
  { name: "ipUniquePaths", label: "Distinct paths from this IP" },
  { name: "methodRarity", label: "Method rarity" },
  { name: "uaRarity", label: "User-agent rarity" },
];

const SPECIAL = /['"<>;`(){}|\\]|%27|%22|%3c|%3e|%3b|\.\.|--/gi;

function extractFeatures(entries: LogEntry[]) {
  const byIp = new Map<string, LogEntry[]>();
  const methodFreq = new Map<string, number>();
  const uaFreq = new Map<string, number>();
  for (const e of entries) {
    (byIp.get(e.ip) ?? byIp.set(e.ip, []).get(e.ip)!).push(e);
    methodFreq.set(e.method, (methodFreq.get(e.method) ?? 0) + 1);
    uaFreq.set(e.ua, (uaFreq.get(e.ua) ?? 0) + 1);
  }

  const ipRate = new Map<number, number>();
  const ipStats = new Map<string, { errorRatio: number; uniquePaths: number }>();
  for (const [ip, list] of byIp) {
    list.sort((a, b) => a.time - b.time);
    // requests within ±30s of each request
    for (let j = 0, lo = 0, hi = 0; j < list.length; j++) {
      while (list[j].time - list[lo].time > 30_000) lo++;
      while (hi < list.length && list[hi].time - list[j].time <= 30_000) hi++;
      ipRate.set(list[j].id, hi - lo);
    }
    const errors = list.filter((e) => e.status >= 400).length;
    ipStats.set(ip, { errorRatio: errors / list.length, uniquePaths: new Set(list.map((e) => e.path)).size });
  }

  const n = entries.length;
  return entries.map((e) => {
    const s = ipStats.get(e.ip)!;
    const query = e.path.split("?")[1] ?? "";
    return [
      Math.floor(e.status / 100),
      Math.log1p(e.size),
      Math.log1p(e.path.length),
      (e.path.match(SPECIAL) ?? []).length,
      query ? query.split("&").length : 0,
      Math.log1p(ipRate.get(e.id) ?? 1),
      s.errorRatio,
      Math.log1p(s.uniquePaths),
      1 - (methodFreq.get(e.method) ?? 0) / n,
      1 - (uaFreq.get(e.ua) ?? 0) / n,
    ];
  });
}

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function analyze(text: string, contamination = 0.05): Analysis {
  const t0 = performance.now();
  const { entries, errors } = parseLogs(text);
  if (!entries.length) throw new Error("No log lines could be parsed. Supported: nginx/apache combined or common format, or LogDefend CSV.");

  const X = extractFeatures(entries);
  const scores = isolationForest(X, { trees: 120, sampleSize: 256, seed: 42 });
  const threshold = [...scores].sort((a, b) => b - a)[Math.max(0, Math.floor(scores.length * contamination) - 1)];
  const threatMap = detectThreats(entries);

  // robust z-scores (median / MAD) to explain why a point is unusual
  const dims = X[0].length;
  const med: number[] = [];
  const scale: number[] = [];
  for (let f = 0; f < dims; f++) {
    const col = X.map((r) => r[f]);
    med[f] = median(col);
    const mad = 1.4826 * median(col.map((v) => Math.abs(v - med[f])));
    // MAD collapses to 0 when most rows share a value; fall back to std, then skip the feature
    const mean = col.reduce((a, b) => a + b, 0) / col.length;
    const std = Math.sqrt(col.reduce((a, b) => a + (b - mean) ** 2, 0) / col.length);
    scale[f] = mad > 1e-9 ? mad : std > 1e-9 ? std : 0;
  }

  const scored: ScoredEntry[] = entries.map((e, i) => {
    const threats = threatMap.get(e.id) ?? [];
    const reasons = X[i]
      .map((v, f) => ({ feature: FEATURES[f].name, z: scale[f] ? (v - med[f]) / scale[f] : 0, value: v }))
      .filter((r) => Math.abs(r.z) > 2)
      .sort((a, b) => Math.abs(b.z) - Math.abs(a.z))
      .slice(0, 3);
    return { ...e, score: scores[i], anomaly: scores[i] >= threshold, threats, severity: worst(threats), reasons };
  });

  const flagged = scored
    .filter((e) => e.anomaly || e.threats.length)
    .sort((a, b) => (b.threats.length ? 1 : 0) - (a.threats.length ? 1 : 0) || b.score - a.score);

  // timeline: per-minute buckets
  const times = scored.map((e) => e.time);
  const tMin = Math.min(...times);
  const tMax = Math.max(...times);
  const bucket = Math.max(60_000, Math.ceil((tMax - tMin) / 120 / 60_000) * 60_000);
  const buckets = new Map<number, { requests: number; anomalies: number; threats: number }>();
  for (let t = Math.floor(tMin / bucket) * bucket; t <= tMax; t += bucket) buckets.set(t, { requests: 0, anomalies: 0, threats: 0 });
  for (const e of scored) {
    const b = buckets.get(Math.floor(e.time / bucket) * bucket)!;
    b.requests++;
    if (e.anomaly) b.anomalies++;
    if (e.threats.length) b.threats++;
  }

  const statusCount = new Map<string, number>();
  scored.forEach((e) => statusCount.set(String(e.status), (statusCount.get(String(e.status)) ?? 0) + 1));

  const tagCount = new Map<ThreatTag, number>();
  scored.forEach((e) => e.threats.forEach((h) => tagCount.set(h.tag, (tagCount.get(h.tag) ?? 0) + 1)));

  const ipAgg = new Map<string, { requests: number; flagged: number; maxScore: number; tags: Set<ThreatTag> }>();
  for (const e of scored) {
    const a = ipAgg.get(e.ip) ?? { requests: 0, flagged: 0, maxScore: 0, tags: new Set<ThreatTag>() };
    a.requests++;
    if (e.anomaly || e.threats.length) a.flagged++;
    a.maxScore = Math.max(a.maxScore, e.score);
    e.threats.forEach((h) => a.tags.add(h.tag));
    ipAgg.set(e.ip, a);
  }

  return {
    entries: scored,
    flagged,
    threshold,
    stats: {
      requests: scored.length,
      uniqueIps: ipAgg.size,
      anomalies: scored.filter((e) => e.anomaly).length,
      threats: scored.filter((e) => e.threats.length).length,
      critical: scored.filter((e) => e.severity === "critical").length,
      high: scored.filter((e) => e.severity === "high").length,
      timeRange: [tMin, tMax],
      parseErrors: errors,
    },
    timeline: [...buckets.entries()].map(([t, v]) => ({ t, ...v })),
    statuses: [...statusCount.entries()].sort((a, b) => b[1] - a[1]).map(([status, count]) => ({ status, count })),
    byTag: [...tagCount.entries()].sort((a, b) => b[1] - a[1]).map(([tag, count]) => ({ tag, count })),
    topIps: [...ipAgg.entries()]
      .map(([ip, a]) => ({ ip, requests: a.requests, flagged: a.flagged, maxScore: a.maxScore, tags: [...a.tags] }))
      .filter((x) => x.flagged)
      .sort((a, b) => b.tags.length - a.tags.length || b.flagged - a.flagged)
      .slice(0, 8),
    ms: performance.now() - t0,
  };
}
