"use client";

import { motion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";

export const STAGES = [
  "Parsing log lines",
  "Extracting 10 behavioural features",
  "Training Isolation Forest · 120 trees",
  "Scanning attack signatures",
  "Building report",
];

export function AnalysisProgress({ stage, source }: { stage: number; source: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      className="relative mx-auto w-full max-w-xl overflow-hidden rounded-3xl border border-line bg-panel p-8"
    >
      <div className="scanline pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-accent/10 to-transparent" />
      <p className="label text-muted">Analysing · {source}</p>
      <ul className="mt-6 space-y-4">
        {STAGES.map((s, i) => {
          const done = i < stage;
          const active = i === stage;
          return (
            <li key={s} className={`flex items-center gap-3 font-mono text-sm ${done || active ? "text-fg" : "text-muted/50"}`}>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-line">
                {done ? <Check className="h-3.5 w-3.5 text-accent" /> : active ? <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" /> : null}
              </span>
              {s}
            </li>
          );
        })}
      </ul>
      <div className="mt-8 h-1 overflow-hidden rounded-full bg-panel-2">
        <motion.div
          className="h-full bg-accent"
          animate={{ width: `${(Math.min(stage, STAGES.length) / STAGES.length) * 100}%` }}
          transition={{ ease: "easeOut" }}
        />
      </div>
    </motion.div>
  );
}
