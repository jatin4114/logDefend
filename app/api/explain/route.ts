import { NextResponse } from "next/server";
import { PLAYBOOK } from "@/lib/explain";
import type { ThreatTag } from "@/lib/types";

/**
 * AI triage for selected log lines.
 * With OPENAI_API_KEY set, an LLM writes the threat + remediation; otherwise the
 * deterministic playbook answers. Only the lines the user selected are sent.
 */
export async function POST(req: Request) {
  let body: { lines?: string[]; tags?: ThreatTag[]; reasons?: string[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const lines = (body.lines ?? []).slice(0, 20).map((l) => String(l).slice(0, 600));
  const tags = (body.tags ?? []).filter((t): t is ThreatTag => t in PLAYBOOK);
  const reasons = (body.reasons ?? []).slice(0, 5).map(String);
  if (!lines.length) return NextResponse.json({ error: "No lines" }, { status: 400 });

  const fallback = () => {
    if (!tags.length) {
      return {
        source: "rules" as const,
        threat:
          "No known attack signature matched. The request was flagged by the Isolation Forest because it is statistically unusual for this traffic" +
          (reasons.length ? ` (${reasons.join(", ")}).` : "."),
        fix: [
          "Check whether the client is a known service, crawler or internal tool.",
          "Look at surrounding requests from the same IP for a pattern.",
          "If benign, consider allow-listing it so it stops skewing the baseline.",
        ],
      };
    }
    return {
      source: "rules" as const,
      threat: tags.map((t) => PLAYBOOK[t].threat).join("\n\n"),
      fix: [...new Set(tags.flatMap((t) => PLAYBOOK[t].fix))].slice(0, 6),
    };
  };

  const key = process.env.OPENAI_API_KEY;
  if (!key) return NextResponse.json(fallback());

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
        temperature: 0.2,
        max_tokens: 500,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'You are a senior security analyst triaging web server access logs. Reply as JSON: {"threat": string (2-4 sentences, plain English, what the attacker is trying and how serious), "fix": string[] (3-5 concrete remediation steps)}. Be specific to the log lines. Do not invent facts not supported by the logs.',
          },
          {
            role: "user",
            content: `Detector tags: ${tags.join(", ") || "none (statistical anomaly)"}\nAnomaly reasons: ${
              reasons.join(", ") || "n/a"
            }\nLog lines:\n${lines.join("\n")}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(String(res.status));
    const json = await res.json();
    const parsed = JSON.parse(json.choices?.[0]?.message?.content ?? "{}");
    if (typeof parsed.threat !== "string" || !Array.isArray(parsed.fix)) throw new Error("bad shape");
    return NextResponse.json({ source: "llm", threat: parsed.threat, fix: parsed.fix.slice(0, 6).map(String) });
  } catch {
    return NextResponse.json(fallback());
  }
}
