"use client";

import * as React from "react";
import { AnimatePresence, animate, motion, useInView } from "framer-motion";
import { Activity, AlertTriangle, Globe2, RotateCcw, ShieldAlert } from "lucide-react";
import { analyze } from "@/lib/analyze";
import { generateSampleLog } from "@/lib/sample";
import { TAG_META } from "@/lib/rules";
import type { Analysis, ScoredEntry } from "@/lib/types";
import { fmtNum, fmtTime } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { InputPanel } from "./input-panel";
import { AnalysisProgress, STAGES } from "./progress";
import { StatusBars, ThreatDonut, TimelineChart } from "./charts";
import { FlaggedTable, TagChip } from "./flagged-table";
import { DetailDrawer } from "./detail-drawer";

type Phase = "idle" | "running" | "done" | "error";

function CountUp({ value }: { value: number }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  React.useEffect(() => {
    if (!inView || !ref.current) return;
    const ctrl = animate(0, value, {
      duration: 1.2,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => ref.current && (ref.current.textContent = fmtNum(Math.round(v))),
    });
    return () => ctrl.stop();
  }, [inView, value]);
  return <span ref={ref}>0</span>;
}

const Panel = ({ title, children, className = "", right }: { title: string; children: React.ReactNode; className?: string; right?: React.ReactNode }) => (
  <motion.section
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    className={`rounded-3xl border border-line bg-panel ${className}`}
  >
    <div className="flex items-center justify-between px-5 pt-5">
      <h2 className="label text-muted">{title}</h2>
      {right}
    </div>
    <div className="p-5 pt-3">{children}</div>
  </motion.section>
);

export function Console() {
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [stage, setStage] = React.useState(0);
  const [source, setSource] = React.useState("");
  const [result, setResult] = React.useState<Analysis | null>(null);
  const [error, setError] = React.useState("");
  const [selected, setSelected] = React.useState<ScoredEntry | null>(null);
  const closeDrawer = React.useCallback(() => setSelected(null), []);

  const run = React.useCallback((text: string, name: string) => {
    setSource(name);
    setPhase("running");
    setStage(0);
    setSelected(null);
    // let the progress UI paint, then compute; keep stages visible briefly so the pipeline is legible
    const started = performance.now();
    let i = 0;
    const tick = window.setInterval(() => setStage(++i), 320);
    window.setTimeout(() => {
      try {
        const a = analyze(text);
        const wait = Math.max(0, STAGES.length * 320 - (performance.now() - started));
        window.setTimeout(() => {
          window.clearInterval(tick);
          setStage(STAGES.length);
          setResult(a);
          setPhase("done");
        }, wait);
      } catch (e) {
        window.clearInterval(tick);
        setError((e as Error).message);
        setPhase("error");
      }
    }, 60);
  }, []);

  // allow /console?sample=1 deep links (used by the landing page CTA)
  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("sample") !== "1") return;
    const id = window.setTimeout(() => run(generateSampleLog(), "sample-access.log"), 0);
    return () => window.clearTimeout(id);
  }, [run]);

  const related = React.useMemo(
    () => (selected && result ? result.flagged.filter((e) => e.ip === selected.ip) : []),
    [selected, result]
  );

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
          <div className="flex items-center gap-4">
            <Logo />
            <span className="label hidden rounded-full border border-line px-3 py-1 text-muted sm:inline">Console</span>
          </div>
          {phase === "done" ? (
            <div className="flex items-center gap-3">
              <span className="hidden font-mono text-xs text-muted md:inline">{source}</span>
              <button
                type="button"
                onClick={() => {
                  setPhase("idle");
                  setResult(null);
                }}
                className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm hover:border-fg"
              >
                <RotateCcw className="h-3.5 w-3.5" /> New analysis
              </button>
            </div>
          ) : null}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-10">
        <AnimatePresence mode="wait">
          {phase === "idle" || phase === "error" ? (
            <motion.div key="idle" exit={{ opacity: 0, y: -10 }} className="py-10">
              {phase === "error" ? (
                <p className="mx-auto mb-6 max-w-3xl rounded-2xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">{error}</p>
              ) : null}
              <InputPanel onText={run} onSample={() => run(generateSampleLog(), "sample-access.log")} />
            </motion.div>
          ) : null}

          {phase === "running" ? (
            <motion.div key="run" className="py-16">
              <AnalysisProgress stage={stage} source={source} />
            </motion.div>
          ) : null}

          {phase === "done" && result ? (
            <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <p className="label text-muted">Report</p>
                  <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                    {result.stats.critical + result.stats.high > 0 ? (
                      <>
                        <span className="text-danger">{fmtNum(result.stats.critical + result.stats.high)}</span> high-risk requests found
                      </>
                    ) : (
                      "No high-risk requests found"
                    )}
                  </h1>
                </div>
                <p className="font-mono text-xs text-muted">
                  {fmtTime(result.stats.timeRange[0])}–{fmtTime(result.stats.timeRange[1])} UTC · analysed in {Math.max(1, Math.round(result.ms))} ms in your browser
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { icon: Activity, label: "Requests", value: result.stats.requests, sub: result.stats.parseErrors ? `${result.stats.parseErrors} unparsed` : "all lines parsed" },
                  { icon: Globe2, label: "Unique clients", value: result.stats.uniqueIps, sub: `${result.topIps.length} with detections` },
                  { icon: AlertTriangle, label: "Anomalies", value: result.stats.anomalies, sub: `score ≥ ${result.threshold.toFixed(2)} (top 5%)`, accent: true },
                  { icon: ShieldAlert, label: "Threat hits", value: result.stats.threats, sub: `${result.stats.critical} critical · ${result.stats.high} high`, danger: true },
                ].map((k, i) => (
                  <motion.div
                    key={k.label}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.06, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-3xl border border-line bg-panel p-5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="label text-muted">{k.label}</span>
                      <k.icon className={`h-4 w-4 ${k.danger ? "text-danger" : k.accent ? "text-accent" : "text-muted"}`} />
                    </div>
                    <p className={`mt-4 text-4xl font-semibold tabular-nums ${k.danger ? "text-danger" : k.accent ? "text-accent" : ""}`}>
                      <CountUp value={k.value} />
                    </p>
                    <p className="mt-1 text-xs text-muted">{k.sub}</p>
                  </motion.div>
                ))}
              </div>

              <div className="grid gap-5 lg:grid-cols-3">
                <Panel
                  title="Traffic timeline"
                  className="lg:col-span-2"
                  right={
                    <div className="flex gap-4 text-xs text-muted">
                      <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-muted" />Requests</span>
                      <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" />Anomalies</span>
                      <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-danger" />Threats</span>
                    </div>
                  }
                >
                  <TimelineChart data={result.timeline} />
                </Panel>
                <Panel title="Threat breakdown">
                  {result.byTag.length ? (
                    <>
                      <ThreatDonut data={result.byTag} />
                      <ul className="mt-3 space-y-2">
                        {result.byTag.map((t) => (
                          <li key={t.tag} className="flex items-center justify-between text-sm">
                            <span className="flex items-center gap-2">
                              <span className="h-2 w-2 rounded-full" style={{ background: TAG_META[t.tag].color }} />
                              {TAG_META[t.tag].label}
                            </span>
                            <span className="font-mono text-xs text-muted">{t.count}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p className="py-16 text-center text-sm text-muted">No signatures matched.</p>
                  )}
                </Panel>
              </div>

              <div className="grid gap-5 lg:grid-cols-3">
                <Panel title="Status codes">
                  <StatusBars data={result.statuses} />
                </Panel>
                <Panel title="Top offending clients" className="lg:col-span-2">
                  <ul className="divide-y divide-line">
                    {result.topIps.map((ip) => (
                      <li key={ip.ip} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm">{ip.ip}</span>
                          <span className="text-xs text-muted">
                            {ip.flagged}/{ip.requests} flagged
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {ip.tags.length ? ip.tags.map((t) => <TagChip key={t} tag={t} />) : <span className="text-xs text-muted">Statistical outlier</span>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>

              <motion.section
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.1 }}
                className="overflow-hidden rounded-3xl border border-line bg-panel"
              >
                <div className="flex items-center justify-between px-5 pt-5">
                  <h2 className="label text-muted">Flagged requests · click a row for AI triage</h2>
                </div>
                <FlaggedTable
                  rows={result.flagged}
                  threshold={result.threshold}
                  tags={result.byTag.map((t) => t.tag)}
                  onSelect={setSelected}
                  selectedId={selected?.id}
                />
              </motion.section>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </main>

      <DetailDrawer entry={selected} related={related} threshold={result?.threshold ?? 1} onClose={closeDrawer} />
    </div>
  );
}
