import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 font-semibold tracking-tight">
      <svg viewBox="0 0 64 64" className="h-7 w-7" aria-hidden>
        <path d="M32 8 52 16v15c0 12-8.4 21.6-20 25-11.6-3.4-20-13-20-25V16z" fill="none" stroke="var(--accent)" strokeWidth="4.5" strokeLinejoin="round" />
        <path d="M21 33h6l3.5-8 4.5 14 3-7h5" fill="none" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>
        LogDefend<span className="text-accent">.AI</span>
      </span>
    </Link>
  );
}
