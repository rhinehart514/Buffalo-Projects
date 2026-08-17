import Link from "next/link";
import type { ReactNode } from "react";

import { AuthProviders } from "../auth-providers";

import { AuthNavActions } from "@/components/auth/AuthNavActions";

const focusRing =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProviders>
      <div className="relative min-h-screen bg-background text-foreground selection:bg-success/20">
        <header className="fixed left-0 right-0 top-0 z-50 px-4 pt-3 md:px-6">
          {/* Floating chrome gets the translucent material; content surfaces
            stay flat. Edge highlight reads as material, not decoration. */}
          <nav
            aria-label="Authentication navigation"
            className="buffalo-public-nav-shell mx-auto flex h-12 max-w-[1180px] items-center justify-between border border-border bg-background px-3.5 md:px-4"
          >
            <Link
              href="/"
              className={`flex min-w-0 items-center gap-2.5 rounded-control no-underline ${focusRing}`}
            >
              <span
                aria-hidden="true"
                className="size-7 shrink-0 rounded-control bg-cover bg-center ring-1 ring-border"
                style={{ backgroundImage: "url('/favicon.svg')" }}
              />
              <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                Buffalo Projects
              </span>
            </Link>
            <div className="flex shrink-0 items-center gap-3">
              <AuthNavActions />
            </div>
          </nav>
        </header>
        <main id="main-content" className="relative z-10">
          {children}
        </main>
      </div>
    </AuthProviders>
  );
}
