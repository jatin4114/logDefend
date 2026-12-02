import type { LogEntry, Severity, ThreatHit, ThreatTag } from "./types";

type Signature = { tag: ThreatTag; severity: Severity; re: RegExp };

const SIGNATURES: Signature[] = [
  { tag: "sqli", severity: "critical", re: /(\bunion\b.{0,40}\bselect\b|\bselect\b.{0,60}\bfrom\b|\bdrop\s+table\b|'\s*or\s*'?\d*'?\s*=\s*'?\d|\bsleep\s*\(|\bbenchmark\s*\(|information_schema|'--|;\s*--)/i },
  { tag: "xss", severity: "high", re: /(<\s*script|on(error|load|mouseover)\s*=|javascript:|<\s*svg|<\s*img[^>]+src|document\.cookie)/i },
  { tag: "traversal", severity: "high", re: /(\.\.\/|\.\.\\|\/etc\/(passwd|shadow)|\bboot\.ini\b)/i },
  { tag: "cmd-injection", severity: "critical", re: /(;|\|\||&&|`|\$\()\s*(cat|ls|wget|curl|nc|bash|sh|whoami|id)\b/i },
  { tag: "sensitive-file", severity: "medium", re: /\/(\.env|\.git\/|\.aws\/|\.ssh\/|wp-config|config\.(php|yml|yaml|json)(\.bak)?|backup\.(zip|tar|sql)|phpmyadmin|server-status)/i },
];

const SCANNER_UA = /(nikto|sqlmap|nmap|masscan|zgrab|acunetix|nessus|wpscan|dirbuster|gobuster|ffuf|nuclei)/i;
const SEVERITY_RANK: Record<Severity, number> = { critical: 4, high: 3, medium: 2, low: 1 };

export const worst = (hits: ThreatHit[]): Severity | null =>
  hits.reduce<Severity | null>((acc, h) => (!acc || SEVERITY_RANK[h.severity] > SEVERITY_RANK[acc] ? h.severity : acc), null);

function decode(s: string) {
  try {
    return decodeURIComponent(s.replace(/\+/g, " "));
  } catch {
    return s;
  }
}

/** Per-request payload signatures plus per-IP behaviour (brute force, flooding). */
export function detectThreats(entries: LogEntry[]): Map<number, ThreatHit[]> {
  const hits = new Map<number, ThreatHit[]>();
  const add = (id: number, h: ThreatHit) => {
    const list = hits.get(id) ?? [];
    if (!list.some((x) => x.tag === h.tag)) list.push(h);
    hits.set(id, list);
  };

  for (const e of entries) {
    const target = decode(e.path);
    for (const s of SIGNATURES) {
      const m = s.re.exec(target);
      if (m) add(e.id, { tag: s.tag, severity: s.severity, evidence: m[0] });
    }
    const ua = SCANNER_UA.exec(e.ua);
    if (ua) add(e.id, { tag: "scanner", severity: "medium", evidence: ua[0] });
  }

  // behavioural rules over sliding windows per IP
  const byIp = new Map<string, LogEntry[]>();
  for (const e of entries) (byIp.get(e.ip) ?? byIp.set(e.ip, []).get(e.ip)!).push(e);

  for (const list of byIp.values()) {
    list.sort((a, b) => a.time - b.time);

    // brute force: ≥ 20 failed auth (401/403) on login-ish paths within 5 minutes
    const fails = list.filter((e) => (e.status === 401 || e.status === 403) && /log-?in|signin|auth|wp-login/i.test(e.path));
    for (let i = 0, j = 0; j < fails.length; j++) {
      while (fails[j].time - fails[i].time > 5 * 60_000) i++;
      if (j - i + 1 >= 20)
        for (let k = i; k <= j; k++)
          add(fails[k].id, { tag: "bruteforce", severity: "high", evidence: `${j - i + 1} failed logins in 5 min` });
    }

    // flood: ≥ 120 requests in 60 seconds from one IP
    for (let i = 0, j = 0; j < list.length; j++) {
      while (list[j].time - list[i].time > 60_000) i++;
      if (j - i + 1 >= 120)
        for (let k = i; k <= j; k++) add(list[k].id, { tag: "flood", severity: "high", evidence: `${j - i + 1} req/min` });
    }
  }
  return hits;
}

export const TAG_META: Record<ThreatTag, { label: string; color: string }> = {
  sqli: { label: "SQL injection", color: "#ff4d6d" },
  "cmd-injection": { label: "Command injection", color: "#ff2e93" },
  xss: { label: "Cross-site scripting", color: "#ff9f1c" },
  traversal: { label: "Path traversal", color: "#f7c948" },
  bruteforce: { label: "Brute force", color: "#a78bfa" },
  flood: { label: "Request flood", color: "#38bdf8" },
  scanner: { label: "Scanner", color: "#2dd4bf" },
  "sensitive-file": { label: "Sensitive file probe", color: "#94a3b8" },
};

export const SEVERITY_COLOR: Record<Severity, string> = {
  critical: "#ff4d6d",
  high: "#ff9f1c",
  medium: "#f7c948",
  low: "#7dd3fc",
};
