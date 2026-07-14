import Link from "next/link";

const focusRing =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const linkClass = `text-[13px] text-foreground-secondary transition-colors hover:text-foreground ${focusRing}`;

// Secondary IA. No Mentors link — that concept lives in the join flow, not a
// public page. The X handle is the one the brand actually owns (page.tsx
// `sameAs`); internal links stay relative so they follow the active scope.
const INTERNAL_LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/developers", label: "Developers" },
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/terms", label: "Terms" },
];

/**
 * The shared public footer. Semantic tokens only, so it renders in both the
 * `.landing-light` and `.dark` scopes applied by PublicThemeProvider.
 */
export function PublicShellFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-4 px-6 py-8 md:flex-row md:items-center md:justify-between md:px-10">
        <Link
          href="/"
          className={`text-[13px] font-semibold tracking-tight text-foreground no-underline ${focusRing}`}
        >
          Buffalo Projects
        </Link>

        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center gap-x-6 gap-y-2"
        >
          {INTERNAL_LINKS.map((link) => (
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
