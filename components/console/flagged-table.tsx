"use client";

import * as React from "react";
import { Search } from "lucide-react";
import type { ScoredEntry, ThreatTag } from "@/lib/types";
import { SEVERITY_COLOR, TAG_META } from "@/lib/rules";
import { cn, fmtTime, safeDecode } from "@/lib/utils";

export function TagChip({ tag, className }: { tag: ThreatTag; className?: string }) {
  const m = TAG_META[tag];
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium", className)}
      style={{ background: `${m.color}1f`, color: m.color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color }} />
      {m.label}
    </span>
  );
}

export function ScoreBar({ score, threshold }: { score: number; threshold: number }) {
  const hot = score >= threshold;
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-panel-2">
        <div className="h-full rounded-full" style={{ width: `${Math.round(score * 100)}%`, background: hot ? "var(--accent)" : "#555b66" }} />
      </div>
      <span className={cn("font-mono text-xs tabular-nums", hot ? "text-accent" : "text-muted")}>{score.toFixed(2)}</span>
    </div>
  );
}

type Props = {
  rows: ScoredEntry[];
  threshold: number;
  tags: ThreatTag[];
  onSelect: (e: ScoredEntry) => void;
  selectedId?: number;
};

export function FlaggedTable({ rows, threshold, tags, onSelect, selectedId }: Props) {
  const [filter, setFilter] = React.useState<ThreatTag | "anomaly" | "all">("all");
  const [q, setQ] = React.useState("");

  const visible = React.useMemo(() => {
    const needle = q.toLowerCase();
    return rows.filter((r) => {
      if (filter === "anomaly" && !(r.anomaly && !r.threats.length)) return false;
      if (filter !== "all" && filter !== "anomaly" && !r.threats.some((t) => t.tag === filter)) return false;
      return !needle || r.ip.includes(needle) || r.path.toLowerCase().includes(needle);
    });
  }, [rows, filter, q]);

  return (
    <div>
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="scrollbar-thin flex gap-2 overflow-x-auto">
          {(["all", ...tags, "anomaly"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                "whitespace-nowrap rounded-full border px-3 py-1 text-xs transition",
                filter === f ? "border-accent bg-accent text-accent-ink" : "border-line text-muted hover:text-fg"
              )}
            >
              {f === "all" ? `All (${rows.length})` : f === "anomaly" ? "Statistical only" : TAG_META[f].label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5">
          <Search className="h-3.5 w-3.5 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter IP or path"
            className="w-36 bg-transparent text-xs outline-none placeholder:text-muted"
          />
        </label>
      </div>

      <div className="scrollbar-thin max-h-[520px] overflow-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="label sticky top-0 z-10 bg-panel text-muted">
            <tr>
              <th className="px-4 py-3 font-normal">Time (UTC)</th>
              <th className="px-4 py-3 font-normal">Client</th>
              <th className="px-4 py-3 font-normal">Request</th>
              <th className="px-4 py-3 font-normal">Status</th>
              <th className="px-4 py-3 font-normal">Anomaly</th>
              <th className="px-4 py-3 font-normal">Detections</th>
            </tr>
          </thead>
          <tbody>
            {visible.slice(0, 300).map((r) => (
              <tr
                key={r.id}
                onClick={() => onSelect(r)}
                className={cn(
                  "cursor-pointer border-t border-line transition-colors hover:bg-panel-2",
                  selectedId === r.id && "bg-panel-2"
                )}
              >
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted">{fmtTime(r.time)}</td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                  {r.severity ? (
                    <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: SEVERITY_COLOR[r.severity] }} />
                  ) : null}
                  {r.ip}
                </td>
                <td className="max-w-[340px] truncate px-4 py-3 font-mono text-xs">
                  <span className="mr-2 text-muted">{r.method}</span>
                  {safeDecode(r.path)}
                </td>
                <td className={cn("px-4 py-3 font-mono text-xs", r.status >= 500 ? "text-danger" : r.status >= 400 ? "text-warn" : "text-muted")}>
                  {r.status}
                </td>
                <td className="px-4 py-3">
                  <ScoreBar score={r.score} threshold={threshold} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {r.threats.length ? (
                      r.threats.map((t) => <TagChip key={t.tag} tag={t.tag} />)
                    ) : (
                      <span className="text-xs text-muted">Unusual pattern</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length > 300 ? (
          <p className="p-4 text-center text-xs text-muted">Showing 300 of {visible.length}. Narrow with filters.</p>
        ) : null}
        {!visible.length ? <p className="p-8 text-center text-sm text-muted">Nothing matches this filter.</p> : null}
      </div>
    </div>
  );
}
