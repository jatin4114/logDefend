import Link from "next/link";
import { ArrowRight, Bot, Radar, ScanLine, ShieldCheck, Upload } from "lucide-react";
import { GithubIcon as Github } from "@/components/github-icon";
import { Logo } from "@/components/logo";
import { HeroTerminal } from "@/components/landing/hero-terminal";
import { TAG_META } from "@/lib/rules";
import type { ThreatTag } from "@/lib/types";

const REPO = "https://github.com/jatin4114/logDefend";

const EXAMPLES: Record<ThreatTag, string> = {
  sqli: "?id=42' UNION SELECT password FROM users--",
  "cmd-injection": "?cmd=;cat /etc/passwd",
  xss: "?q=<script>alert(document.cookie)</script>",
  traversal: "/static/..%2f..%2fetc%2fshadow",
  "sensitive-file": "/.env  /.git/config  /backup.zip",
  scanner: "User-Agent: Nikto/2.5.0",
  bruteforce: "140× POST /login → 401 in 3 min",
  flood: "420 req/min from one client",
};

const STEPS = [
  {
    icon: Upload,
    title: "Ingest",
    text: "Drop an nginx/apache access log (or paste lines). It's parsed into structured requests in your browser; nothing is uploaded.",
  },
  {
    icon: Radar,
    title: "Detect",
    text: "Ten behavioural features per request feed an Isolation Forest, while signatures and sliding-window rules catch known attack families.",
  },
  {
    icon: Bot,
    title: "Triage",
    text: "Click any flagged request: an LLM (or the built-in playbook) explains the threat in plain English and lists concrete fixes.",
  },
];

export default function Home() {
  return (
    <div className="relative overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-x-0 top-0 h-[720px]" />
      <div className="glow pointer-events-none absolute inset-x-0 top-0 h-[720px]" />

      <header className="relative z-10 mx-auto flex h-20 max-w-7xl items-center justify-between px-5">
        <Logo />
        <nav className="hidden items-center gap-8 text-sm text-muted md:flex">
          <a href="#how" className="hover:text-fg">How it works</a>
          <a href="#detections" className="hover:text-fg">Detections</a>
          <a href={REPO} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-fg">
            <Github className="h-4 w-4" /> Source
          </a>
        </nav>
        <Link href="/console" className="rounded-full border border-line px-5 py-2 text-sm font-medium hover:border-fg">
          Open console
        </Link>
      </header>

      <section className="relative z-10 mx-auto grid max-w-7xl items-center gap-14 px-5 pb-24 pt-10 lg:grid-cols-[1fr_1.05fr] lg:pt-16">
        <div>
          <p className="label inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1.5 text-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" /> AI log security · runs in your browser
          </p>
          <h1 className="mt-7 text-5xl font-semibold leading-[0.95] tracking-tight sm:text-7xl">
            Insights
            <br />
            beyond <span className="text-accent">logs.</span>
          </h1>
          <p className="mt-7 max-w-lg text-lg leading-relaxed text-muted">
            Drop in your web server logs. LogDefend finds the anomalies with an Isolation Forest, names the attacks, and tells you
            how to fix them.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link
              href="/console?sample=1"
              className="group inline-flex items-center gap-2 rounded-full bg-accent px-7 py-4 text-sm font-semibold text-accent-ink transition hover:brightness-110"
            >
              Analyse sample logs <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link href="/console" className="inline-flex items-center gap-2 rounded-full border border-line px-7 py-4 text-sm font-semibold hover:border-fg">
              <Upload className="h-4 w-4" /> Upload your own
            </Link>
          </div>
          <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-line pt-6">
            {[
              ["120", "isolation trees"],
              ["10", "behavioural features"],
              ["8", "attack families"],
            ].map(([n, l]) => (
              <div key={l}>
                <dt className="text-3xl font-semibold tabular-nums">{n}</dt>
                <dd className="mt-1 text-xs text-muted">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
        <HeroTerminal />
      </section>

      <section id="how" className="relative z-10 border-t border-line bg-panel/40">
        <div className="mx-auto max-w-7xl px-5 py-24">
          <p className="label text-accent">How it works</p>
          <h2 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">From raw lines to a fix list in seconds.</h2>
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="rounded-3xl border border-line bg-panel p-7">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-panel-2">
                    <s.icon className="h-5 w-5 text-accent" />
                  </span>
                  <span className="font-mono text-xs text-muted">0{i + 1}</span>
                </div>
                <h3 className="mt-8 text-2xl font-semibold">{s.title}</h3>
                <p className="mt-3 leading-relaxed text-muted">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="detections" className="relative z-10 border-t border-line">
        <div className="mx-auto max-w-7xl px-5 py-24">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="label text-accent">Detections</p>
              <h2 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">What it catches.</h2>
            </div>
            <p className="max-w-sm text-muted">
              Signatures name the attack. The Isolation Forest catches the weird stuff no rule anticipated.
            </p>
          </div>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(Object.keys(TAG_META) as ThreatTag[]).map((t) => (
              <div key={t} className="group rounded-3xl border border-line bg-panel p-6 transition-colors hover:border-[color:var(--c)]" style={{ ["--c" as string]: TAG_META[t].color }}>
                <span className="flex items-center gap-2 text-sm font-semibold" style={{ color: TAG_META[t].color }}>
                  <ScanLine className="h-4 w-4" /> {TAG_META[t].label}
                </span>
                <code className="mt-5 block break-all rounded-xl bg-bg p-3 font-mono text-[11px] leading-relaxed text-muted">{EXAMPLES[t]}</code>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-10 text-sm text-muted md:flex-row md:items-center md:justify-between">
          <p>
            Originally built at a hackathon with Django, scikit-learn, GPT-3.5 and a fine-tuned Llama. Rebuilt as a browser-first
            Next.js demo.
          </p>
          <a href={REPO} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-fg">
            <Github className="h-4 w-4" /> jatin4114/logDefend
          </a>
        </div>
      </footer>
    </div>
  );
}
