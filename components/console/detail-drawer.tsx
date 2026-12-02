"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, Loader2, ShieldAlert, X } from "lucide-react";
import { FEATURES } from "@/lib/analyze";
import { SEVERITY_COLOR } from "@/lib/rules";
import type { ScoredEntry } from "@/lib/types";
import { fmtTime, safeDecode } from "@/lib/utils";
import { ScoreBar, TagChip } from "./flagged-table";

type Triage = { source: "llm" | "rules"; threat: string; fix: string[] };

export function DetailDrawer({
  entry,
  related,
  threshold,
  onClose,
}: {
  entry: ScoredEntry | null;
  related: ScoredEntry[];
  threshold: number;
  onClose: () => void;
}) {
  // keyed by entry id so switching rows never shows a stale answer
  const [answer, setAnswer] = React.useState<{ id: number; data: Triage } | null>(null);
  const triage = entry && answer?.id === entry.id ? answer.data : null;
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [entry?.id, onClose]);

  const runTriage = async () => {
    if (!entry) return;
    setLoading(true);
    try {
      const lines = [entry.raw, ...related.filter((r) => r.id !== entry.id).slice(0, 8).map((r) => r.raw)];
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines,
          tags: entry.threats.map((t) => t.tag),
          reasons: entry.reasons.map((r) => FEATURES.find((f) => f.name === r.feature)?.label ?? r.feature),
        }),
      });
      setAnswer({ id: entry.id, data: await res.json() });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {entry ? (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            role="dialog"
            aria-label="Request details"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 260, damping: 32 }}
            className="scrollbar-thin fixed inset-y-0 right-0 z-50 w-full max-w-xl overflow-y-auto border-l border-line bg-panel"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-panel/90 px-6 py-4 backdrop-blur">
              <div className="flex items-center gap-3">
                <ShieldAlert className="h-5 w-5" style={{ color: entry.severity ? SEVERITY_COLOR[entry.severity] : "var(--accent)" }} />
                <span className="font-semibold">{entry.severity ? `${entry.severity[0].toUpperCase()}${entry.severity.slice(1)} severity` : "Statistical anomaly"}</span>
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="rounded-full border border-line p-2 hover:border-fg">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-7 p-6">
              <section>
                <p className="label text-muted">Request</p>
                <p className="mt-2 break-all font-mono text-sm">
                  <span className="text-muted">{entry.method} </span>
                  {safeDecode(entry.path)}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
                  <div className="rounded-2xl border border-line p-3">
                    <p className="label text-muted">Client</p>
                    <p className="mt-1 font-mono text-xs">{entry.ip}</p>
                  </div>
                  <div className="rounded-2xl border border-line p-3">
                    <p className="label text-muted">Time</p>
                    <p className="mt-1 font-mono text-xs">{fmtTime(entry.time)}</p>
                  </div>
                  <div className="rounded-2xl border border-line p-3">
                    <p className="label text-muted">Status</p>
                    <p className="mt-1 font-mono text-xs">{entry.status}</p>
                  </div>
                </div>
              </section>

              <section>
                <p className="label text-muted">Why it was flagged</p>
                <div className="mt-3 space-y-3">
                  <div className="flex items-center justify-between rounded-2xl border border-line p-3">
                    <span className="text-sm">Isolation Forest score</span>
                    <ScoreBar score={entry.score} threshold={threshold} />
                  </div>
                  {entry.threats.map((t) => (
                    <div key={t.tag} className="flex items-center justify-between gap-3 rounded-2xl border border-line p-3">
                      <TagChip tag={t.tag} />
                      <code className="truncate font-mono text-xs text-muted">{t.evidence}</code>
                    </div>
                  ))}
                  {entry.reasons.map((r) => (
                    <div key={r.feature} className="flex items-center justify-between rounded-2xl border border-line p-3 text-sm">
                      <span>{FEATURES.find((f) => f.name === r.feature)?.label}</span>
                      <span className="font-mono text-xs text-accent">
                        {Math.abs(r.z) >= 10 ? (r.z > 0 ? "≫ +10σ" : "≪ −10σ") : `${r.z > 0 ? "+" : ""}${r.z.toFixed(1)}σ`}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-3xl border border-line bg-panel-2 p-5">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-2 font-semibold">
                    <Bot className="h-4 w-4 text-accent" /> AI triage
                  </p>
                  {triage ? (
                    <span className="label text-muted">{triage.source === "llm" ? "LLM" : "Playbook"}</span>
                  ) : null}
                </div>
                {!triage ? (
                  <>
                    <p className="mt-2 text-sm text-muted">
                      Explain the threat and suggest fixes for this request and {Math.min(8, Math.max(0, related.length - 1))} related lines from{" "}
                      {entry.ip}.
                    </p>
                    <button
                      type="button"
                      onClick={runTriage}
                      disabled={loading}
                      className="mt-4 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink disabled:opacity-60"
                    >
                      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}
                      {loading ? "Analysing…" : "Explain this threat"}
                    </button>
                  </>
                ) : (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-4">
                    <p className="whitespace-pre-line text-sm leading-relaxed">{triage.threat}</p>
                    <div>
                      <p className="label text-muted">Recommended actions</p>
                      <ol className="mt-3 space-y-2">
                        {triage.fix.map((f, i) => (
                          <li key={i} className="flex gap-3 text-sm">
                            <span className="font-mono text-xs text-accent">0{i + 1}</span>
                            <span className="text-muted">{f}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </motion.div>
                )}
              </section>

              <section>
                <p className="label text-muted">Raw line</p>
                <pre className="scrollbar-thin mt-2 overflow-x-auto rounded-2xl border border-line bg-bg p-4 font-mono text-[11px] leading-relaxed text-muted">
                  {entry.raw}
                </pre>
              </section>
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}
