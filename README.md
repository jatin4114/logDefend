# LogDefend.AI

**Insights beyond logs.** Drop in a web server access log and LogDefend finds statistical anomalies with an Isolation Forest, names known attacks with signatures and behavioural rules, and explains each threat with AI-assisted triage.

Analysis runs entirely in the browser. Only the lines you choose to triage are sent to the server (and on to an LLM, if one is configured).

## Features

- **Input:** nginx/apache *combined* or *common* log format, or the CSV export from the original LogDefend. Upload, paste, or use the built-in synthetic sample.
- **Isolation Forest** (implemented from scratch in TypeScript, 120 trees, ψ = 256) over 10 behavioural features: status class, response size, URL length, special characters, query params, per-IP request rate, per-IP error ratio, per-IP distinct paths, method rarity and user-agent rarity.
- **Signatures + behaviour rules:** SQL injection, command injection, XSS, path traversal, sensitive-file probes, scanner user agents, brute force (≥ 20 failed logins / 5 min) and request floods (≥ 120 req / min).
- **Explainability:** each flagged request shows its anomaly score, matched evidence, and the features that deviate most from normal (robust z-scores).
- **AI triage:** `POST /api/explain` uses OpenAI when `OPENAI_API_KEY` is set and falls back to a built-in remediation playbook otherwise.
- **Report:** KPIs, traffic timeline, threat breakdown, status codes, top offending clients, and a filterable table of flagged requests.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000  ·  /console for the app
```

Requires Node 20+.

## Environment

Copy `.env.example` to `.env.local`. Everything is optional:

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | Enables LLM triage. Without it the playbook answers. |
| `OPENAI_MODEL` | Defaults to `gpt-4o-mini`. |

## Deploy

Import the repo into Vercel (framework: Next.js), add any env vars, and deploy. There's no database and no background workers.

## About the sample data

`lib/sample.ts` generates a deterministic synthetic log: about 1.6k requests of normal shop traffic and crawlers, plus injected SQLi, XSS, a Nikto scan with traversal and sensitive-file probes, a credential-stuffing burst and an API flood. All IPs come from the RFC 5737 documentation ranges.

## History

LogDefend started as a hackathon team project built with Django, pandas/scikit-learn (Isolation Forest, K-Means, LOF), GPT-3.5 and a fine-tuned Llama. That code lives in [`legacy/`](legacy/). This branch rebuilds it as a browser-first Next.js app that can be hosted for free.
