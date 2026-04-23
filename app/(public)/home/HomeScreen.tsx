"use client";

import gsap from "gsap";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type React from "react";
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

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div
      className="group relative rounded-2xl border border-white/10 bg-white/[0.02] p-6 transition-all hover:border-white/20 hover:bg-white/[0.04]"
      style={{ opacity: 1 }}
    >
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
        {icon}
      </div>
      <h3 className="font-display text-base font-semibold tracking-[-0.01em] text-white">
        {title}
      </h3>
      <p className="mt-2 text-[13px] leading-relaxed text-white/50">
        {description}
      </p>
    </div>
  );
}

function BuilderShowcase({ data }: { data: BuilderShowcaseData }) {
  const topLanguages = data.languages
    ? Object.entries(data.languages)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 4)
    : [];

  return (
    <div data-hero-mockup className="relative">
      <div className="absolute -inset-4 rounded-3xl bg-gradient-to-b from-white/[0.03] to-transparent blur-xl" />
      <Link href={`/b/${data.handle}`} className="group relative block">
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#0a0a0a] shadow-2xl shadow-black/50 transition-all duration-300 group-hover:border-white/[0.1] group-hover:shadow-black/70">
          <div className="border-b border-white/[0.04] bg-white/[0.01] px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex gap-1.5">
                <div className="h-2.5 w-2.5 rounded-full bg-white/10" />
                <div className="h-2.5 w-2.5 rounded-full bg-white/10" />
                <div className="h-2.5 w-2.5 rounded-full bg-white/10" />
              </div>
              <div className="ml-3 flex-1 rounded-md bg-white/[0.03] px-3 py-1.5">
                <span className="font-mono text-[11px] text-white/30">
                  buffaloprojects.com/b/
                  <span className="text-white/50">{data.handle}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-start gap-4">
              {data.avatarUrl ? (
                <div
                  className="h-14 w-14 shrink-0 rounded-full bg-gradient-to-br from-white/10 to-white/[0.02] bg-cover bg-center ring-2 ring-white/[0.06]"
                  style={{ backgroundImage: `url(${data.avatarUrl})` }}
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-white/10 to-white/[0.02] ring-2 ring-white/[0.06]">
                  <span className="font-display text-lg font-semibold text-white/60">
                    {data.name.charAt(0)}
                  </span>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-xl font-semibold tracking-[-0.02em] text-white">
                  {data.name}
                </h3>
                {data.oneLiner && (
                  <p className="mt-1 text-sm text-white/50">{data.oneLiner}</p>
                )}
              </div>
            </div>

            {topLanguages.length > 0 && (
              <div className="mt-5">
                <div className="flex h-1 overflow-hidden rounded-full bg-white/[0.04]">
                  {topLanguages.map(([lang, pct]) => (
                    <div
                      key={lang}
                      className="transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: LANG_COLORS[lang] ?? "#6366f1",
                      }}
                    />
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-3">
                  {topLanguages.map(([lang, pct]) => (
                    <span
                      key={lang}
                      className="flex items-center text-[11px] text-white/40"
                    >
                      <span
                        className="mr-1.5 inline-block h-2 w-2 rounded-full"
                        style={{
                          backgroundColor: LANG_COLORS[lang] ?? "#6366f1",
                        }}
                      />
                      {lang}{" "}
                      <span className="ml-1 text-white/25">
                        {Math.round(pct)}%
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {data.projects.map((project) => (
                <div
                  key={project.name}
                  className="rounded-xl border border-white/[0.04] bg-white/[0.01] p-3.5 transition-colors hover:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-2">
                    <div className="flex h-5 w-5 items-center justify-center rounded-md bg-white/[0.04]">
                      <svg
                        className="h-3 w-3 text-white/40"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
                        />
                      </svg>
                    </div>
                    <span className="font-mono text-[13px] text-white/80">
                      {project.name}
                    </span>
                  </div>
                  {project.meta && (
                    <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-white/35">
                      {project.meta}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {data.vouches.length > 0 && (
              <div className="mt-5 space-y-3">
                {data.vouches.slice(0, 1).map((vouch, i) => (
                  <div
                    key={i}
                    className="relative rounded-xl border border-white/[0.04] bg-gradient-to-br from-white/[0.02] to-transparent p-4"
                  >
                    <svg
                      className="absolute right-4 top-4 h-6 w-6 text-white/[0.04]"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
                    </svg>
                    <p className="text-[13px] leading-relaxed text-white/60">
                      {vouch.text}
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <div className="h-5 w-5 rounded-full bg-white/10" />
                      <span className="text-[11px] font-medium text-white/40">
                        {vouch.author}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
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

      gsap.from("[data-hero-badge]", {
        opacity: 0,
        y: 8,
        duration: 0.5,
        delay: 0.05,
        ease: "power3.out",
      });

      gsap.from("[data-hero-title]", {
        opacity: 0,
        y: 20,
        duration: 0.7,
        delay: 0.1,
        ease: "power3.out",
      });

      gsap.from("[data-hero-sub]", {
        opacity: 0,
        y: 16,
        duration: 0.7,
        delay: 0.2,
        ease: "power3.out",
      });

      gsap.from("[data-hero-ctas]", {
        opacity: 0,
        y: 16,
        duration: 0.7,
        delay: 0.3,
        ease: "power3.out",
      });

      gsap.from("[data-hero-mockup]", {
        opacity: 0,
        y: 32,
        scale: 0.98,
        duration: 0.9,
        delay: 0.4,
        ease: "power3.out",
      });
    }, containerRef);

    return () => ctx.revert();
  }, [loading]);

  if (loading) {
    return <div className="min-h-screen bg-[#050505]" />;
  }

  const primaryHref = isAuthenticated ? "/dashboard" : "/signup";
  const primaryLabel = isAuthenticated ? "Open Dashboard" : "Get Started";

  return (
    <div
      ref={containerRef}
      className="relative min-h-screen bg-[#050505] overflow-hidden"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-0 h-[600px] w-[1000px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-b from-indigo-500/[0.07] to-transparent blur-3xl" />
        <div className="absolute right-0 top-1/4 h-[400px] w-[400px] translate-x-1/2 rounded-full bg-gradient-to-l from-purple-500/[0.05] to-transparent blur-3xl" />
      </div>

      <section className="relative mx-auto max-w-6xl px-6 pb-20 pt-32 sm:px-8 sm:pt-40">
        <div className="grid gap-16 lg:grid-cols-2 lg:gap-12">
          <div className="flex flex-col justify-center">
            <div
              data-hero-badge
              className="mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.06] bg-white/[0.02] px-3 py-1.5"
            >
              <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-white/50">
                Open Source
              </span>
            </div>

            <h1
              data-hero-title
              className="font-display text-[clamp(2.5rem,6vw,4rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-white"
            >
              Your work.
              <br />
              <span className="bg-gradient-to-r from-white/60 to-white/40 bg-clip-text text-transparent">
                Verified.
              </span>
            </h1>

            <p
              data-hero-sub
              className="mt-6 max-w-md text-base leading-relaxed text-white/45"
            >
              The accelerator for student builders. Your projects sync from
              GitHub. Peers vouch for your work. Opportunities find you.
            </p>

            <div data-hero-ctas className="mt-8 flex items-center gap-4">
              <button
                onClick={() => router.push(primaryHref)}
                className="group relative inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-medium text-black transition-all hover:bg-white/90"
              >
                {primaryLabel}
                <svg
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </button>
              <Link
                href="/opportunities"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-5 py-2.5 text-sm font-medium text-white/70 transition-all hover:border-white/[0.12] hover:bg-white/[0.04] hover:text-white/90"
              >
                Browse Opportunities
              </Link>
            </div>

            <div className="mt-12 flex items-center gap-6 border-t border-white/[0.04] pt-8">
              <div>
                <div className="font-display text-2xl font-semibold text-white">
                  100%
                </div>
                <div className="text-[11px] text-white/35">Free forever</div>
              </div>
              <div className="h-8 w-px bg-white/[0.06]" />
              <div>
                <div className="font-display text-2xl font-semibold text-white">
                  Open
                </div>
                <div className="text-[11px] text-white/35">Source code</div>
              </div>
              <div className="h-8 w-px bg-white/[0.06]" />
              <div>
                <div className="font-display text-2xl font-semibold text-white">
                  Any
                </div>
                <div className="text-[11px] text-white/35">Student</div>
              </div>
            </div>
          </div>

          <div className="relative lg:mt-8">
            {showcase && <BuilderShowcase data={showcase} />}
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-6xl px-6 py-20 sm:px-8">
        <div className="mb-12 text-center">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-white/90">
            Built for builders
          </h2>
          <p className="mt-2 text-sm text-white/40">
            Everything you need to turn projects into proof.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard
            icon={
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"
                />
              </svg>
            }
            title="GitHub Sync"
            description="Connect once. Your projects, commits, and languages update automatically."
          />
          <FeatureCard
            icon={
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
            title="Peer Vouches"
            description="Real humans verify your work. Specific, credible, and attached to actual projects."
          />
          <FeatureCard
            icon={
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            }
            title="Opportunity Matching"
            description="Internships, grants, and collaborations matched to what you've actually built."
          />
        </div>
      </section>

      <footer className="relative mx-auto max-w-6xl px-6 py-12 sm:px-8">
        <div className="flex flex-col items-center justify-between gap-4 border-t border-white/[0.04] pt-8 sm:flex-row">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-white/10">
              <span className="font-display text-xs font-bold text-white">
                B
              </span>
            </div>
            <span className="text-sm font-medium text-white/60">
              Buffalo Projects
            </span>
          </div>
          <div className="flex items-center gap-6 text-[12px] text-white/30">
            <span>&copy; {new Date().getFullYear()}</span>
            <Link
              href="/legal/terms"
              className="transition-colors hover:text-white/50"
            >
              Terms
            </Link>
            <Link
              href="/legal/privacy"
              className="transition-colors hover:text-white/50"
            >
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
