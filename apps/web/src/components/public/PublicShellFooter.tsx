"use client";

import Link from "next/link";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";
import { PUBLIC_FOOTER_LINKS } from "./publicNavigation";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bp-focus)]";
const linkClass = `bp-hover-link text-[12px] text-[var(--bp-text-muted)] hover:text-[var(--bp-text)] ${focusRing}`;

export function PublicShellFooter() {
  return (
    <footer
      data-public-shell-footer
      className="bp-system border-t border-[var(--bp-border)] bg-[var(--bp-field)] text-[var(--bp-text)]"
    >
      <div className="mx-auto flex max-w-[1180px] flex-col gap-5 px-6 py-8 md:flex-row md:items-center md:justify-between md:px-10">
        <Link
          href="/"
          data-brand-link
          className={`inline-flex min-h-11 items-center gap-2 text-[13px] font-semibold tracking-[.06em] text-[var(--bp-text)] ${focusRing}`}
        >
          <BuffaloProjectsMark className="size-6" />
          <span>Buffalo Projects</span>
        </Link>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          {PUBLIC_FOOTER_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={linkClass}>
              {link.label}
            </Link>
          ))}
          <a
            href="https://x.com/buffaloprojects"
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            X
          </a>
        </nav>
      </div>
    </footer>
  );
}
