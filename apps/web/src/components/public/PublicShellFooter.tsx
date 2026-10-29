"use client";

import Link from "next/link";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";
import { PUBLIC_FOOTER_LINKS } from "./publicNavigation";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bp-focus)]";
const linkClass = `bp-hover-link text-[13px] text-[var(--bp-text-muted)] hover:text-[var(--bp-text)] ${focusRing}`;

export function PublicShellFooter() {
  return (
    <footer
      data-public-shell-footer
      className="bp-system border-t border-[var(--bp-border)] bg-[var(--bp-field)] text-[var(--bp-text)] print:hidden"
    >
      <div className="mx-auto grid max-w-[1180px] gap-8 px-6 py-6 sm:px-6 md:grid-cols-[minmax(12rem,0.7fr)_minmax(0,1.3fr)] md:items-start md:py-6">
        <Link
          href="/"
          data-brand-link
          className={`inline-flex min-h-11 w-fit items-center gap-2 rounded-control text-[13px] font-semibold text-[var(--bp-text)] ${focusRing}`}
        >
          <BuffaloProjectsMark className="size-6" />
          <span>Buffalo Projects</span>
        </Link>
        <nav aria-label="Footer" className="min-w-0">
          <ul className="grid grid-cols-2 gap-x-6 gap-y-0 sm:grid-cols-3">
            {PUBLIC_FOOTER_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={`${linkClass} inline-flex min-h-11 items-center`}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <a
                href="https://x.com/buffaloprojects"
                target="_blank"
                rel="noreferrer"
                className={`${linkClass} inline-flex min-h-11 items-center`}
              >
                Updates on X ↗
              </a>
            </li>
            <li>
              <a
                href="https://www.linkedin.com/company/buffalo-projects/"
                target="_blank"
                rel="noreferrer"
                className={`${linkClass} inline-flex min-h-11 items-center`}
              >
                LinkedIn ↗
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
