import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui-next";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen bg-background text-foreground selection:bg-primary/20">
      <header className="fixed left-0 right-0 top-0 z-50 border-b border-glass-border bg-surface-elevated/80 backdrop-blur-md">
        <nav
          aria-label="Authentication navigation"
          className="flex items-center justify-between px-6 py-3 md:px-10"
        >
          <Link
            href="/"
            className={`text-[13px] font-semibold uppercase tracking-[0.18em] text-foreground-secondary transition-colors hover:text-foreground ${focusRing}`}
          >
            Buffalo Projects
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/signin"
              className={`text-[13px] text-foreground-secondary transition-colors hover:text-foreground ${focusRing}`}
            >
              Sign in
            </Link>
            <Button asChild size="sm">
              <Link href="/join">Show your work</Link>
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
