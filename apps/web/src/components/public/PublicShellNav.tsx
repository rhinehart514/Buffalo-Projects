"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const darkFocusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
const signalFocusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#075dff]";

/** Minimal public navigation for Buffalo Projects and its public utilities. */
export function PublicShellNav() {
  const pathname = usePathname();
  const isDesignLibrary = pathname === "/" || pathname === "/design";
  const focusRing = isDesignLibrary ? signalFocusRing : darkFocusRing;

  if (isDesignLibrary) {
    return null;
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 h-14 border-b border-white/20 bg-black text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-white focus:px-3 focus:py-2 focus:text-black"
      >
        Skip to content
      </a>
      <nav
        aria-label="Main navigation"
        className="mx-auto flex h-14 max-w-[1180px] items-center justify-between gap-5 px-6 md:px-10"
      >
        <Link
          href="/"
          className={`inline-flex min-h-11 shrink-0 items-center text-[15px] font-semibold tracking-tight ${focusRing}`}
        >
          Buffalo Projects
        </Link>
        <div className="flex min-w-0 items-center gap-3 overflow-x-auto [scrollbar-width:none] sm:gap-5 [&::-webkit-scrollbar]:hidden">
          <Link
            href="/events"
            className={`inline-flex min-h-11 shrink-0 items-center text-[12px] text-white/60 transition-colors hover:text-white sm:text-[13px] ${focusRing}`}
          >
            Buffalo calendar
          </Link>
          <Link
            href="/jobs"
            className={`inline-flex min-h-11 shrink-0 items-center text-[12px] text-white/60 transition-colors hover:text-white sm:text-[13px] ${focusRing}`}
          >
            Jobs
          </Link>
          <Link
            href="/design"
            className={`inline-flex min-h-11 shrink-0 items-center border-b border-current text-xs font-semibold sm:text-[13px] ${focusRing}`}
          >
            Design library
          </Link>
        </div>
      </nav>
    </header>
  );
}
