import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Public Layout — Accelerator site
 * Minimal nav: just the wordmark and apply CTA
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen bg-black text-white">
      {/* Minimal nav */}
      <nav className="fixed left-0 right-0 top-0 z-50 flex items-center justify-between px-6 py-5 md:px-16 lg:px-24">
        <Link
          href="/"
          className="text-sm font-bold uppercase tracking-[0.15em] text-white/70 transition-colors hover:text-white"
        >
          Buffalo Projects
        </Link>
        <Link
          href="/apply"
          className="text-sm font-medium uppercase tracking-[0.15em] text-white/50 transition-colors hover:text-white"
        >
          Apply
        </Link>
      </nav>

      {/* Main content — no pt offset, hero handles its own spacing */}
      <main id="main-content" className="relative z-10">
        {children}
      </main>
    </div>
  );
}
