"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { analyze } from "@/lib/analyze";
import { generateSampleLog } from "@/lib/sample";
import { TAG_META } from "@/lib/rules";
import type { ScoredEntry } from "@/lib/types";
import { fmtTime, safeDecode } from "@/lib/utils";

/** Streams sample log lines and lights up detections as they arrive. */
export function HeroTerminal() {
  const [feed, setFeed] = React.useState<ScoredEntry[]>([]);
  const [stats, setStats] = React.useState({ seen: 0, threats: 0 });

  React.useEffect(() => {
    const a = analyze(generateSampleLog());
    // a readable mix: mostly normal traffic with a threat every few lines
    const normal = a.entries.filter((e) => !e.threats.length && !e.anomaly);
    const threats = a.entries.filter((e) => e.threats.length && !e.threats.some((t) => t.tag === "flood" || t.tag === "bruteforce"));
    const brute = a.entries.find((e) => e.threats.some((t) => t.tag === "bruteforce"));
    const flood = a.entries.find((e) => e.threats.some((t) => t.tag === "flood"));
    const seq: ScoredEntry[] = [];
    let ti = 0;
    const extra = [brute, flood].filter(Boolean) as ScoredEntry[];
    for (let i = 0; i < 80; i++) {
      if (i % 4 === 3) {
        const pool = [...threats, ...extra];
        seq.push(pool[ti++ % pool.length]);
      } else seq.push(normal[(i * 7) % normal.length]);
    }

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let i = 0;
    const push = () => {
      const e = { ...seq[i % seq.length], id: i };
      setFeed((f) => [...f.slice(-8), e]);
      setStats((s) => ({ seen: s.seen + 1, threats: s.threats + (e.threats.length ? 1 : 0) }));
      i++;
    };
    if (reduce) {
      for (let k = 0; k < 9; k++) push();
      return;
    }
    push();
    const id = window.setInterval(push, 650);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-line bg-panel shadow-[0_40px_120px_-40px_rgba(200,255,46,0.25)]">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <div className="flex gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[#2a2f3a]" />
          <span className="h-3 w-3 rounded-full bg-[#2a2f3a]" />
          <span className="h-3 w-3 rounded-full bg-[#2a2f3a]" />
        </div>
        <span className="font-mono text-xs text-muted">tail -f access.log | logdefend</span>
        <span className="flex items-center gap-1.5 font-mono text-[11px] text-accent">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> live
        </span>
      </div>

      <div className="relative h-[360px] overflow-hidden p-4 font-mono text-[11.5px] leading-relaxed">
        <AnimatePresence initial={false}>
          {feed.map((e) => {
            const t = e.threats[0];
            const color = t ? TAG_META[t.tag].color : undefined;
            return (
              <motion.div
                key={e.id}
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="mb-1.5 flex items-start gap-3 rounded-lg px-2 py-1"
                style={t ? { background: `${color}14`, boxShadow: `inset 2px 0 0 ${color}` } : undefined}
              >
                <span className="shrink-0 text-muted/60">{fmtTime(e.time)}</span>
                <span className="w-[110px] shrink-0 truncate text-muted">{e.ip}</span>
                <span className="min-w-0 flex-1 truncate" style={{ color: color ?? "var(--fg)" }}>
                  {e.method} {safeDecode(e.path)}
                </span>
                {t ? (
                  <span className="shrink-0 rounded-full px-2 text-[10px] font-semibold" style={{ background: color, color: "#06070a" }}>
                    {TAG_META[t.tag].label}
                  </span>
                ) : (
                  <span className="shrink-0 text-muted/50">{e.status}</span>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-panel to-transparent" />
      </div>

      <div className="grid grid-cols-2 border-t border-line">
        <div className="border-r border-line px-5 py-3">
          <p className="label text-muted">Lines scanned</p>
          <p className="mt-1 font-mono text-lg tabular-nums">{stats.seen}</p>
        </div>
        <div className="px-5 py-3">
          <p className="label text-muted">Threats flagged</p>
          <p className="mt-1 font-mono text-lg tabular-nums text-danger">{stats.threats}</p>
        </div>
      </div>
    </div>
  );
}
