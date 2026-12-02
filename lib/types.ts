export type LogEntry = {
  id: number;
  ip: string;
  /** epoch ms */
  time: number;
  method: string;
  path: string;
  status: number;
  size: number;
  referrer: string;
  ua: string;
  raw: string;
};

export type Severity = "critical" | "high" | "medium" | "low";

export type ThreatTag =
  | "sqli"
  | "xss"
  | "traversal"
  | "scanner"
  | "bruteforce"
  | "flood"
  | "sensitive-file"
  | "cmd-injection";

export type ThreatHit = { tag: ThreatTag; severity: Severity; evidence: string };

export type FeatureName =
  | "status"
  | "size"
  | "pathLength"
  | "specialChars"
  | "queryParams"
  | "ipRate"
  | "ipErrorRatio"
  | "ipUniquePaths"
  | "methodRarity"
  | "uaRarity";

export type ScoredEntry = LogEntry & {
  /** isolation-forest anomaly score, 0..1 (higher = more anomalous) */
  score: number;
  anomaly: boolean;
  threats: ThreatHit[];
  severity: Severity | null;
  /** top features that pushed this entry away from normal */
  reasons: { feature: FeatureName; z: number; value: number }[];
};

export type Analysis = {
  entries: ScoredEntry[];
  flagged: ScoredEntry[];
  threshold: number;
  stats: {
    requests: number;
    uniqueIps: number;
    anomalies: number;
    threats: number;
    critical: number;
    high: number;
    timeRange: [number, number];
    parseErrors: number;
  };
  timeline: { t: number; requests: number; anomalies: number; threats: number }[];
  statuses: { status: string; count: number }[];
  byTag: { tag: ThreatTag; count: number }[];
  topIps: { ip: string; requests: number; flagged: number; maxScore: number; tags: ThreatTag[] }[];
  ms: number;
};
