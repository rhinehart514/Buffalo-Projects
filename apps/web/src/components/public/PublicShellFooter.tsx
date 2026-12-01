"use client";

import Link from "next/link";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";
import { PUBLIC_FOOTER_GROUPS } from "./publicNavigation";

import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bp-focus)]";
const linkClass = `bp-hover-link text-[13px] text-[var(--bp-text-muted)] hover:text-[var(--bp-text)] ${focusRing}`;

/** Signed out: the door. Signed in: the way back to your work. */
function FooterAccount() {
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  // The header's You button starts auth once the page is idle.
  if (!initialized) {
    return null;
  }
  if (user) {
    return (
      <Link
        href="/app"
        className={cn(linkClass, "inline-flex min-h-11 w-fit items-center")}
      >
        Your projects →
      </Link>
    );
  }
  return (
    <div className="grid max-w-88 gap-2">
      <p className="text-[13px] leading-[1.45] text-[var(--bp-text-muted)]">
        Save jobs and events, and hear when something new opens.
      </p>
      <EmailDoorField actionLabel="Continue with email" />
    </div>
  );
}

function footerGroupId(label: string): string {
  return `footer-${label.toLowerCase().replaceAll(" ", "-")}`;
}

export function PublicShellFooter() {
  return (
    <footer
      data-public-shell-footer
      className="bp-system bg-[var(--bp-field)] text-[var(--bp-text)] print:hidden"
    >
      <div className="mx-auto grid max-w-295 gap-8 px-6 py-6 sm:px-6 md:grid-cols-[minmax(12rem,0.7fr)_minmax(0,1.3fr)] md:items-start md:py-6">
        <div className="grid content-start gap-3">
          <Link
            href="/"
            data-brand-link
            className={cn(
              "inline-flex min-h-11 w-fit items-center gap-3 rounded-control text-[14px] font-semibold tracking-[-0.01em] text-[var(--bp-text)]",
              focusRing,
            )}
          >
            <BuffaloProjectsMark className="size-8" />
            <span>Buffalo Projects</span>
          </Link>
          <FooterAccount />
        </div>
        <nav
          aria-label="Footer"
          className="grid min-w-0 grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3"
        >
          {PUBLIC_FOOTER_GROUPS.map((group) => (
            <section
              key={group.label}
              aria-labelledby={footerGroupId(group.label)}
            >
              <h2
                id={footerGroupId(group.label)}
                className="text-sm font-medium text-[var(--bp-text)]"
              >
                {group.label}
              </h2>
              <ul className="mt-1 grid">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className={cn(
                        linkClass,
                        "inline-flex min-h-11 items-center",
                      )}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
                {group.label === "Buffalo Projects" ? (
                  <>
                    <li>
                      <a
                        href="https://x.com/buffaloprojects"
                        target="_blank"
                        rel="noreferrer"
                        className={cn(
                          linkClass,
                          "inline-flex min-h-11 items-center",
                        )}
                      >
                        Updates on X ↗
                      </a>
                    </li>
                    <li>
                      <a
                        href="https://www.linkedin.com/company/buffalo-projects/"
                        target="_blank"
                        rel="noreferrer"
                        className={cn(
                          linkClass,
                          "inline-flex min-h-11 items-center",
                        )}
                      >
                        LinkedIn ↗
                      </a>
                    </li>
                  </>
                ) : null}
              </ul>
            </section>
          ))}
        </nav>
      </div>
    </footer>
  );
}
