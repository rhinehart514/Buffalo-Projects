import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { AuthProviders } from "../auth-providers";

import { AuthNavActions } from "@/components/auth/AuthNavActions";
import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const focusRing =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProviders>
      <div className="bp-system relative min-h-screen bg-background text-foreground selection:bg-primary/20">
        <header className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background px-4 md:px-8">
          <nav
            aria-label="Authentication navigation"
            className="mx-auto flex h-14 max-w-[1180px] items-center justify-between gap-4"
          >
            <Link
              href="/"
              data-brand-link
              className={`flex min-w-0 items-center gap-2.5 rounded-control no-underline ${focusRing}`}
            >
              <BuffaloProjectsMark className="size-7" />
              <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                Buffalo Projects
              </span>
            </Link>
            <div className="flex shrink-0 items-center gap-3">
              {/* AuthNavActions reads search params; without a boundary every
                  statically rendered auth page fails the production build. */}
              <Suspense fallback={null}>
                <AuthNavActions />
              </Suspense>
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
