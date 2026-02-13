import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Public Layout — Accelerator site
 * Minimal nav: wordmark + apply CTA, all-black + blue accent
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen bg-black text-white">
      {/* Nav */}
      <nav className="fixed left-0 right-0 top-0 z-50 bg-black/80 backdrop-blur-md border-b border-white/5">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="font-mono text-sm font-bold tracking-tight text-white/70 transition-colors hover:text-white"
          >
            BUFFALO PROJECTS
          </Link>
          <Link
            href="/apply"
            className="rounded bg-[#3B82F6] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2563EB]"
          >
            Apply now
          </Link>
        </div>
      </nav>

      {/* Main content */}
      <main id="main-content" className="relative z-10">
        {children}
      </main>
    </div>
  );
}
