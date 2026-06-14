import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui-next";

const focusRing =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen bg-background text-foreground selection:bg-success/20">
      <header className="fixed left-0 right-0 top-0 z-50 px-4 pt-3 md:px-6">
        {/* Floating chrome gets the translucent material; content surfaces
            stay flat. Edge highlight reads as material, not decoration. */}
        <nav
          aria-label="Authentication navigation"
          className="buffalo-public-nav-shell mx-auto flex h-12 max-w-[1180px] items-center justify-between border border-border bg-background/60 px-3.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-xl md:px-4"
        >
          <Link
            href="/"
            className={`flex min-w-0 items-center gap-2.5 rounded-control no-underline ${focusRing}`}
          >
            <span
              aria-hidden="true"
              className="size-7 shrink-0 rounded-control bg-cover bg-center ring-1 ring-border"
              style={{ backgroundImage: "url('/logo.png')" }}
            />
            <span className="truncate text-sm font-semibold tracking-tight text-foreground">
              Buffalo Projects
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-3">
            <Link
              href="/signin"
              className={`hidden text-sm text-foreground-secondary transition-colors hover:text-foreground sm:inline-flex ${focusRing}`}
            >
              Sign in
            </Link>
            <Button asChild size="sm" className="buffalo-nav-action">
              <Link href="/join">
                <span className="sm:hidden">Start</span>
                <span className="hidden sm:inline">Show your work</span>
              </Link>
            </Button>
          </div>
        </nav>
      </header>
      <main id="main-content" className="relative z-10">
        {children}
      </main>
    </div>
  );
}
