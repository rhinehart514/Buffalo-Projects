"use client";

import Link from "next/link";

import { PUBLIC_FOOTER_LINKS } from "./publicNavigation";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bp-focus)]";
const linkClass = `text-[12px] text-[var(--bp-text-muted)] transition-colors duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] hover:text-[var(--bp-text)] motion-reduce:transition-none ${focusRing}`;

export function PublicShellFooter() {
  return (
    <footer
      data-public-shell-footer
      className="bp-system border-t border-[var(--bp-border)] bg-[var(--bp-field)] text-[var(--bp-text)]"
    >
      <div className="mx-auto flex max-w-[1180px] flex-col gap-5 px-6 py-8 md:flex-row md:items-center md:justify-between md:px-10">
        <Link
          href="/"
          className={`text-[13px] font-semibold tracking-[.06em] text-[var(--bp-text)] ${focusRing}`}
        >
          Buffalo Projects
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
