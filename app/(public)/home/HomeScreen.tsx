"use client";

import gsap from "gsap";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useAuthStore } from "@/stores/authStore";

export interface BuilderShowcaseData {
  name: string;
  handle: string;
  oneLiner?: string;
  avatarUrl?: string;
  languages?: Record<string, number>;
  projects: { name: string; meta: string }[];
  vouches: { text: string; author: string }[];
}

const LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Go: "#00ADD8",
  Rust: "#dea584",
  Shell: "#89e051",
};

function BuilderShowcase({ data }: { data: BuilderShowcaseData }) {
  const topLanguages = data.languages
    ? Object.entries(data.languages)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
    : [];

  return (
    <div data-hero-mockup className="mt-12 w-full sm:mt-16">
      <Link href={`/b/${data.handle}`} className="group block">
        <div className="overflow-hidden rounded-xl border border-[rgba(240,237,230,0.08)] bg-[#151413] transition-colors group-hover:border-[rgba(240,237,230,0.14)]">
          {/* URL bar — no fake browser chrome dots */}
          <div className="border-b border-[rgba(240,237,230,0.06)] px-4 py-2.5 sm:px-5">
            <span className="font-mono text-[11px] text-[#6b6862]">
              buffalo.dev/b/
              <span className="text-[#a8a49c]">{data.handle}</span>
            </span>
          </div>

          <div className="grid gap-4 p-4 sm:grid-cols-[1.2fr_0.8fr] sm:p-5">
            {/* Profile + projects */}
            <div className="space-y-4">
              <div className="flex items-start gap-3.5">
                {data.avatarUrl ? (
                  <div
                    className="h-11 w-11 shrink-0 rounded-full bg-[rgba(240,237,230,0.06)] bg-cover bg-center"
                    style={{ backgroundImage: `url(${data.avatarUrl})` }}
                  />
                ) : (
                  <div className="h-11 w-11 shrink-0 rounded-full bg-[rgba(240,237,230,0.06)]" />
                )}
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#f0ede6]">
                    {data.name}
                  </h3>
                  {data.oneLiner && (
                    <p className="mt-0.5 text-sm leading-relaxed text-[#a8a49c]">
                      {data.oneLiner}
                    </p>
                  )}
                </div>
              </div>

              {topLanguages.length > 0 && (
                <div>
                  <div className="flex h-1.5 overflow-hidden rounded-full bg-[rgba(240,237,230,0.04)]">
                    {topLanguages.map(([lang, pct]) => (
                      <div
                        key={lang}
                        style={{
                          width: `${pct}%`,
                          backgroundColor: LANG_COLORS[lang] ?? "#6366f1",
                        }}
                      />
                    ))}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-3">
                    {topLanguages.map(([lang, pct]) => (
                      <span
                        key={lang}
                        className="flex items-center text-[10px] text-[#6b6862]"
                      >
                        <span
                          className="mr-1 inline-block h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: LANG_COLORS[lang] ?? "#6366f1",
                          }}
                        />
                        {lang} {Math.round(pct)}%
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {data.projects.length > 0 && (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {data.projects.map((project) => (
                    <div
                      key={project.name}
                      className="rounded-lg border border-[rgba(240,237,230,0.06)] bg-[rgba(240,237,230,0.015)] px-3.5 py-3"
                    >
                      <div className="font-mono text-[13px] text-[#f0ede6]">
                        {project.name}
                      </div>
                      {project.meta && (
                        <div className="mt-1 text-xs leading-relaxed text-[#6b6862] line-clamp-2">
                          {project.meta}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Vouches + opportunity */}
            <div className="space-y-3">
              {data.vouches.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#6b6862]">
                    Vouches
                  </div>
                  {data.vouches.map((vouch, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-[rgba(240,237,230,0.06)] bg-[rgba(240,237,230,0.015)] px-3.5 py-2.5"
                    >
                      <p className="text-[13px] leading-relaxed text-[#a8a49c]">
                        &ldquo;{vouch.text}&rdquo;
                      </p>
                      <div className="mt-1 text-[10px] text-[#6b6862]">
                        {vouch.author}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-lg border border-[rgba(99,102,241,0.15)] bg-[rgba(99,102,241,0.06)] px-3.5 py-3">
                <div className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#a5b4fc]">
                  Matched opportunity
                </div>
                <div className="mt-1.5 text-sm font-medium text-[#f0ede6]">
                  Based on what you build
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#a8a49c]">
                  Internships, grants, and collabs surface when your work
                  matches what someone needs.
                </p>
              </div>
            </div>
          </div>
        </div>
      </Link>
    </div>
  );
}

export function HomeScreen({ showcase }: { showcase?: BuilderShowcaseData }) {
  const { user, loading } = useAuthStore();
  const router = useRouter();
  const isAuthenticated = !loading && !!user;
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (loading) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        return;
      }

      gsap.from("[data-hero-title]", {
        opacity: 0,
        y: 16,
        duration: 0.7,
        delay: 0.1,
        ease: "power3.out",
      });

      gsap.from("[data-hero-sub]", {
        opacity: 0,
        y: 12,
        duration: 0.7,
        delay: 0.24,
        ease: "power3.out",
      });

      gsap.from("[data-hero-ctas]", {
        opacity: 0,
        y: 12,
        duration: 0.7,
        delay: 0.38,
        ease: "power3.out",
      });

      gsap.from("[data-hero-mockup]", {
        opacity: 0,
        y: 24,
        duration: 0.9,
        delay: 0.52,
        ease: "power3.out",
      });

      gsap.from("[data-value-prop]", {
        opacity: 0,
        y: 16,
        duration: 0.7,
        stagger: 0.1,
        scrollTrigger: undefined,
        ease: "power3.out",
      });
    }, containerRef);

    return () => ctx.revert();
  }, [loading]);

  if (loading) {
    return <div className="min-h-screen bg-background" />;
  }

  const primaryHref = isAuthenticated ? "/dashboard" : "/signup";
  const primaryLabel = isAuthenticated ? "Open dashboard" : "Start building";

  return (
    <div ref={containerRef} className="relative bg-background">
      <section className="mx-auto w-full max-w-5xl px-6 pb-16 pt-28 sm:px-8 sm:pt-36 lg:px-10">
        <h1
          data-hero-title
          className="max-w-3xl font-display text-[clamp(2.25rem,5vw,4.5rem)] font-semibold leading-[1.05] tracking-[-0.04em] text-[#f0ede6]"
        >
          You built something real.
          <br />
          <span className="text-[#a8a49c]">Make it count.</span>
        </h1>

        <p
          data-hero-sub
          className="mt-5 max-w-lg text-[15px] leading-relaxed text-[#a8a49c]"
        >
          The open-source accelerator for student entrepreneurs and
          differentiators. Your work becomes a live page. Your peers vouch for
          it. Opportunities find you.
        </p>

        <div data-hero-ctas className="mt-8 flex items-center gap-3">
          <button
            onClick={() => router.push(primaryHref)}
            className="rounded-md bg-[#f0ede6] px-5 py-2.5 text-sm font-medium text-[#0d0c0b] shadow-[rgba(255,255,255,0.2)_0px_0.5px_0px_0px_inset,rgba(0,0,0,0.3)_0px_0px_0px_0.5px_inset] transition-opacity hover:opacity-85"
          >
            {primaryLabel}
          </button>
          <Link
            href="/opportunities"
            className="rounded-md px-5 py-2.5 text-sm font-medium text-[#a8a49c] transition-colors hover:text-[#f0ede6]"
          >
            Browse opportunities
          </Link>
        </div>

        {showcase && <BuilderShowcase data={showcase} />}
      </section>

      {/* Value props — tight, no cards, just text */}
      <section className="mx-auto w-full max-w-5xl border-t border-[rgba(240,237,230,0.06)] px-6 py-20 sm:px-8 lg:px-10">
        <div className="grid gap-12 sm:grid-cols-3 sm:gap-8">
          <div data-value-prop>
            <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#f0ede6]">
              A page that builds itself.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6b6862]">
              Connect your GitHub. Keep shipping. Your page stays current
              without you touching it.
            </p>
          </div>
          <div data-value-prop>
            <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#f0ede6]">
              Proof from people who saw it.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6b6862]">
              Vouches are specific, human, and attached to work that actually
              happened.
            </p>
          </div>
          <div data-value-prop>
            <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#f0ede6]">
              A warmer path to opportunity.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6b6862]">
              Internships, grants, and collabs connect to what you make — not
              resume theater.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom CTA + Footer */}
      <section className="mx-auto w-full max-w-5xl px-6 pb-12 sm:px-8 lg:px-10">
        <div className="text-center">
          <p className="text-sm text-[#6b6862]">
            Free · Open source · Open to any student
          </p>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-5xl px-6 pb-16 sm:px-8 lg:px-10">
        <div className="flex items-center justify-center gap-4 text-xs text-[#6b6862]/60">
          <span>&copy; {new Date().getFullYear()} Buffalo Projects</span>
          <span className="text-[#6b6862]/30">·</span>
          <Link
            href="/legal/terms"
            className="hover:text-[#6b6862] transition-colors"
          >
            Terms
          </Link>
          <span className="text-[#6b6862]/30">·</span>
          <Link
            href="/legal/privacy"
            className="hover:text-[#6b6862] transition-colors"
          >
            Privacy
          </Link>
        </div>
      </footer>
    </div>
  );
}
