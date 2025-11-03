import Link from "next/link";

import { cn } from "@/lib/utils";

const footerLinks: Array<
  | { label: string; href: string; external?: false }
  | { label: string; href: string; external: true }
> = [
  { label: "Community", href: "/projects" },
  { label: "Resources", href: "/resources" },
  { label: "About", href: "/about" },
  {
    label: "Support",
    href: "mailto:hello@buffaloprojects.com",
    external: true,
  },
];

export function AppFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        "border-t border-white/10 bg-[#0b0d0f]/80 backdrop-blur-xl",
        className,
      )}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl space-y-4">
            <div className="inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/5 px-4 py-2">
              <span className="font-display text-xs uppercase tracking-[0.28em] text-primary/80">
                Buffalo Projects
              </span>
              <span className="h-1 w-1 rounded-full bg-primary/70" />
              <span className="text-xs uppercase tracking-[0.28em] text-muted-foreground/80">
                Build in public
              </span>
            </div>
            <h2 className="font-display text-3xl text-foreground sm:text-4xl">
              The entrepreneurial nerve center for Buffalo builders.
            </h2>
            <p className="text-sm leading-6 text-muted-foreground">
              Collaborate with classmates, track pivots, and publish your
              progress with a platform designed for the modern founder. Crafted
              in Buffalo, for Buffalo.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground sm:grid-cols-4">
            {footerLinks.map((link) =>
              link.external ? (
                <a
                  key={link.label}
                  href={link.href}
                  className="transition-colors hover:text-foreground"
                >
                  {link.label}
                </a>
              ) : (
                <Link
                  key={link.label}
                  href={link.href}
                  className="transition-colors hover:text-foreground"
                >
                  {link.label}
                </Link>
              ),
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-white/10 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {new Date().getFullYear()} Buffalo Projects. All rights reserved.
          </span>
          <div className="flex gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1">
              <span
                className="h-2 w-2 rounded-full bg-primary"
                aria-hidden="true"
              />
              <span>Realtime sync</span>
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1">
              <span
                className="h-2 w-2 rounded-full bg-emerald-400"
                aria-hidden="true"
              />
              <span>Secure by Firebase</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default AppFooter;
