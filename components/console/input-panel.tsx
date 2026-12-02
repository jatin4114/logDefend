"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { ClipboardPaste, FileUp, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  onText: (text: string, source: string) => void;
  onSample: () => void;
};

export function InputPanel({ onText, onSample }: Props) {
  const [drag, setDrag] = React.useState(false);
  const [paste, setPaste] = React.useState(false);
  const [value, setValue] = React.useState("");
  const fileRef = React.useRef<HTMLInputElement>(null);

  const readFile = async (f: File) => {
    if (f.size > 15 * 1024 * 1024) return alert("Please use a file under 15 MB for the browser demo.");
    onText(await f.text(), f.name);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="mx-auto w-full max-w-3xl"
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f) readFile(f);
        }}
        className={cn(
          "relative overflow-hidden rounded-3xl border border-dashed bg-panel p-10 text-center transition-colors sm:p-14",
          drag ? "border-accent bg-accent/5" : "border-line"
        )}
      >
        <div className="glow pointer-events-none absolute inset-0" />
        <div className="relative">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-panel-2">
            <FileUp className="h-6 w-6 text-accent" />
          </div>
          <h2 className="mt-6 text-2xl font-semibold sm:text-3xl">Drop an access log to analyse</h2>
          <p className="mx-auto mt-3 max-w-md text-muted">
            nginx / apache <span className="text-fg">combined</span> or <span className="text-fg">common</span> format, or a
            LogDefend CSV. Analysis runs entirely in your browser.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onSample}
              className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-ink transition hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" /> Analyse sample logs
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-full border border-line px-6 py-3 text-sm font-semibold transition hover:border-fg"
            >
              <FileUp className="h-4 w-4" /> Upload file
            </button>
            <button
              type="button"
              onClick={() => setPaste((p) => !p)}
              className="inline-flex items-center gap-2 rounded-full border border-line px-6 py-3 text-sm font-semibold transition hover:border-fg"
            >
              <ClipboardPaste className="h-4 w-4" /> Paste lines
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".log,.txt,.csv,text/plain,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) readFile(f);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      </div>

      {paste ? (
        <div className="mt-5 rounded-3xl border border-line bg-panel p-5">
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            rows={8}
            placeholder={'203.0.113.9 - - [28/Nov/2026:09:14:02 +0000] "GET /search?q=<script> HTTP/1.1" 200 512 "-" "Mozilla/5.0"'}
            className="scrollbar-thin w-full resize-y rounded-2xl border border-line bg-bg p-4 font-mono text-xs leading-relaxed outline-none focus:border-accent"
          />
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              disabled={!value.trim()}
              onClick={() => onText(value, "pasted lines")}
              className="rounded-full bg-fg px-5 py-2.5 text-sm font-semibold text-bg disabled:opacity-40"
            >
              Analyse
            </button>
          </div>
        </div>
      ) : null}
    </motion.div>
  );
}
