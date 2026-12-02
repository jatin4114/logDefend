import type { ThreatTag } from "./types";

/** Deterministic triage notes used when no LLM key is configured (and as LLM context). */
export const PLAYBOOK: Record<ThreatTag, { threat: string; fix: string[] }> = {
  sqli: {
    threat:
      "SQL injection: the request smuggles SQL syntax into a parameter, trying to read or modify the database (e.g. dump users/passwords, drop tables, or time-based blind probing with SLEEP).",
    fix: [
      "Use parameterised queries / an ORM everywhere; never concatenate request input into SQL.",
      "Return generic 500 pages: a 500 on an injected payload often confirms the injection point.",
      "Add a WAF rule for UNION/SELECT/SLEEP patterns and rate-limit the source IP.",
      "Audit the database account: least privilege, no DROP/ALTER for the web user.",
    ],
  },
  "cmd-injection": {
    threat: "OS command injection: shell metacharacters followed by a command (cat, wget, id…) try to run code on the server.",
    fix: [
      "Never pass request input to a shell; use language APIs or strict allow-lists.",
      "Disable or remove CGI scripts that are not needed.",
      "Run the web process as an unprivileged user inside a container.",
    ],
  },
  xss: {
    threat:
      "Cross-site scripting: script or event-handler payloads are reflected through a parameter so they execute in a victim's browser, typically to steal session cookies.",
    fix: [
      "Context-aware output encoding on every reflected value (search terms, refs).",
      "Set a strict Content-Security-Policy and mark cookies HttpOnly + SameSite.",
      "Validate and length-limit query parameters on the server.",
    ],
  },
  traversal: {
    threat: "Path traversal: ../ sequences (often URL-encoded) attempt to escape the web root and read files like /etc/passwd or /etc/shadow.",
    fix: [
      "Resolve and normalise paths, then verify they stay inside the allowed directory.",
      "Serve static files through the web server, not application code that takes file names from input.",
      "Block encoded traversal sequences (..%2f) at the edge.",
    ],
  },
  "sensitive-file": {
    threat: "Sensitive file probing: requests for .env, .git, cloud credentials, backups or admin panels look for leaked secrets and forgotten endpoints.",
    fix: [
      "Make sure secrets and VCS folders are never deployed to the web root.",
      "Deny dotfiles and backup extensions in the web server config.",
      "Rotate any credentials that may have been exposed.",
    ],
  },
  scanner: {
    threat: "Automated vulnerability scanner: the user agent identifies a known scanning tool sweeping the site for weaknesses. It is often the precursor to a targeted attack.",
    fix: [
      "Block or challenge known scanner user agents and the source IP.",
      "Review which probed paths returned 200: those are your real exposure.",
      "Add the IP to a temporary deny list and alert on repeat visits.",
    ],
  },
  bruteforce: {
    threat: "Brute force / credential stuffing: a burst of failed logins from one IP, usually a script cycling through leaked username/password pairs.",
    fix: [
      "Rate-limit and progressively delay failed logins per IP and per account.",
      "Add MFA and breached-password checks; lock out after repeated failures.",
      "Check whether the final request succeeded (302/200): that account may be compromised.",
    ],
  },
  flood: {
    threat: "Request flood: one client is sending far more requests per minute than any normal visitor, degrading service (an application-layer DoS or aggressive scraping).",
    fix: [
      "Per-IP and per-route rate limits at the CDN / reverse proxy (429 responses were already being returned, which is good).",
      "Cache hot API responses and enable bot management / challenge pages.",
      "Block the source if traffic does not match a known partner or crawler.",
    ],
  },
};
