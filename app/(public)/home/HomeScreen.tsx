"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { useAuthStore } from "@/stores/authStore";

function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const prefersReducedMotion =
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;
  useEffect(() => {
    if (prefersReducedMotion) {
      setOn(true);
      return;
    }
    const el = ref.current;
    if (!el) {
      return;
    }
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setTimeout(() => setOn(true), delay);
          obs.unobserve(el);
        }
      },
      { threshold: 0.12 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [delay, prefersReducedMotion]);
  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out will-change-transform ${on ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"} ${className}`}
    >
      {children}
    </div>
  );
}

export function HomeScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const isAuthenticated = !authLoading && !!user;

  return (
    <div className="bg-[#111114] text-white selection:bg-blue-400/20 overflow-x-hidden">
      {/* ────────────────────────────────────────────────────────────────
          The entire above-fold: name + one sentence + apply.
          No explaining. No hero paragraph. Trust the reader.
          ──────────────────────────────────────────────────────────────── */}
      <section className="min-h-[100svh] flex flex-col px-6 md:px-12 lg:px-20">
        <div className="flex-1 flex items-end pb-[12vh]">
          <div>
            <Reveal>
              <h1 className="text-[clamp(3.2rem,9vw,7rem)] font-bold leading-[0.88] tracking-[-0.045em] text-white/[0.08]">
                Buffalo
                <br />
                Projects
              </h1>
            </Reveal>
            <Reveal delay={120}>
              <p className="mt-6 text-lg md:text-xl text-white/50 max-w-md leading-relaxed">
                Five weeks building something real. A proof page that follows
                you after.
              </p>
            </Reveal>
            <Reveal delay={200}>
              <div className="mt-8 flex items-center gap-6">
                <Link
                  href={isAuthenticated ? "/dashboard" : "/apply"}
                  className="text-sm font-medium text-black bg-white px-6 py-3 rounded-md hover:bg-white/90 transition-colors"
                >
                  {isAuthenticated ? "Dashboard" : "Apply for Spring 2026"}
                </Link>
                <Link
                  href="/program"
                  className="text-sm text-white/35 hover:text-white/60 transition-colors"
                >
                  How it works
                </Link>
              </div>
            </Reveal>
          </div>
        </div>
        {/* Scroll indicator */}
        <div className="pb-8 flex justify-center">
          <Reveal delay={600}>
            <div className="w-px h-8 bg-gradient-to-b from-transparent to-white/20" />
          </Reveal>
        </div>
      </section>

      {/* ────────────────────────────────────────────────────────────────
          The proof page IS the pitch. No explanation section needed.
          Show the artifact. Let it speak.
          ──────────────────────────────────────────────────────────────── */}
      <section className="px-6 md:px-12 lg:px-20 pb-32 pt-16">
        <Reveal>
          <p className="text-sm text-white/25 mb-10">
            Every builder gets one of these →
          </p>
        </Reveal>

        <Reveal delay={80}>
          <div className="max-w-2xl">
            {/* Proof page — rendered exactly like the real thing */}
            <div className="border border-white/[0.08] rounded-lg bg-[#161619] overflow-hidden">
              {/* Identity band */}
              <div className="px-6 pt-6 pb-5 border-b border-white/[0.05]">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-blue-500/15 border border-blue-500/20 flex items-center justify-center text-base font-bold text-blue-400">
                    A
                  </div>
                  <div>
                    <p className="text-base font-semibold text-white">
                      Alex Chen
                    </p>
                    <p className="text-sm text-white/40">
                      Building a local food marketplace
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 mt-4 text-xs">
                  <span className="text-white/25 font-mono">Spring 2026</span>
                  <span className="text-white/10">·</span>
                  <span className="text-white/25">Builder</span>
                  <span className="text-white/10">·</span>
                  <span className="inline-flex items-center gap-1.5 text-green-400/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-400/60 animate-pulse" />
                    Active 2d ago
                  </span>
                </div>
                <div className="flex gap-2 mt-3">
                  {["react", "next.js", "stripe"].map((t) => (
                    <span
                      key={t}
                      className="text-[11px] text-white/30 border border-white/[0.08] px-2 py-0.5 rounded"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              {/* Milestones */}
              <div className="px-6 py-5">
                <p className="text-[10px] font-mono text-white/20 uppercase tracking-wider mb-4">
                  Milestones
                </p>

                <div className="space-y-4">
                  <div className="border-l-2 border-blue-500/30 pl-4">
                    <div className="flex items-baseline justify-between">
                      <p className="text-xs font-medium text-white/60">
                        Week 1 — Orientation
                      </p>
                      <span className="text-[10px] text-white/15 font-mono">
                        Mar 10
                      </span>
                    </div>
                    <p className="text-sm text-white/45 mt-1 leading-relaxed">
                      Validated problem with 12 user interviews. Food deserts in
                      East Side — 3 corner stores, zero fresh produce within
                      walking distance.
                    </p>
                  </div>

                  <div className="border-l-2 border-blue-500/30 pl-4">
                    <div className="flex items-baseline justify-between">
                      <p className="text-xs font-medium text-white/60">
                        Week 2 — Build Sprint
                      </p>
                      <span className="text-[10px] text-white/15 font-mono">
                        Mar 17
                      </span>
                    </div>
                    <p className="text-sm text-white/45 mt-1 leading-relaxed">
                      MVP live at freshbflo.com. Next.js + Stripe. 4 local farms
                      onboarded. First order placed by someone I don&apos;t
                      know.
                    </p>
                  </div>

                  <div className="border-l-2 border-blue-500/20 pl-4">
                    <div className="flex items-baseline justify-between">
                      <p className="text-xs font-medium text-white/60">
                        Week 3 — Distribution
                      </p>
                      <span className="text-[10px] text-white/15 font-mono">
                        Mar 24
                      </span>
                    </div>
                    <p className="text-sm text-white/45 mt-1 leading-relaxed">
                      Flyers in laundromats outperformed Instagram ads 3:1. 23
                      signups this week. Physical distribution in a digital
                      world — who knew.
                    </p>
                  </div>
                </div>
              </div>

              {/* Matched opportunities */}
              <div className="px-6 py-4 border-t border-white/[0.05] bg-[#131316]">
                <p className="text-[10px] font-mono text-white/20 uppercase tracking-wider mb-3">
                  Matched opportunities
                </p>
                <div className="flex gap-3">
                  <span className="text-xs text-white/40">
                    43North Fellowship
                  </span>
                  <span className="text-white/10">·</span>
                  <span className="text-xs text-white/40">
                    Tech Buffalo Mentorship
                  </span>
                </div>
              </div>

              {/* URL bar */}
              <div className="px-6 py-3 border-t border-white/[0.04] bg-[#0f0f12]">
                <p className="text-[11px] font-mono text-white/15">
                  buffaloprojects.com/b/alex-chen
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ────────────────────────────────────────────────────────────────
          The how — but as a compressed list, not sections.
          Respects the reader's time.
          ──────────────────────────────────────────────────────────────── */}
      <section className="px-6 md:px-12 lg:px-20 py-24 border-t border-white/[0.06]">
        <div className="max-w-5xl">
          <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-x-16 gap-y-12">
            {/* Left: section anchor */}
            <Reveal>
              <p className="text-sm text-white/25 md:sticky md:top-24">
                How it works
              </p>
            </Reveal>

            {/* Right: the three things */}
            <div className="space-y-10">
              <Reveal delay={40}>
                <div>
                  <p className="text-xl font-semibold text-white">
                    Pick a track
                  </p>
                  <p className="mt-2 text-sm text-white/40 leading-relaxed max-w-lg">
                    <strong className="text-white/60">Builder</strong> — you
                    have an idea, you want to ship it and pitch at Demo Day.
                    <br />
                    <strong className="text-white/60">Operator</strong> — you
                    want to build something that changes how you work. Automate,
                    redesign, prove impact.
                  </p>
                </div>
              </Reveal>

              <Reveal delay={80}>
                <div>
                  <p className="text-xl font-semibold text-white">
                    Ship for 5 weeks
                  </p>
                  <p className="mt-2 text-sm text-white/40 leading-relaxed max-w-lg">
                    Weekly milestones with your pod of 4-6 builders. Office
                    hours when you&apos;re stuck. Mentors who&apos;ve done it.
                    Everything you ship goes on your proof page automatically.
                  </p>
                </div>
              </Reveal>

              <Reveal delay={120}>
                <div>
                  <p className="text-xl font-semibold text-white">
                    Opportunities find you
                  </p>
                  <p className="mt-2 text-sm text-white/40 leading-relaxed max-w-lg">
                    Your proof page connects to internships, jobs, grants, and
                    mentorship in the WNY ecosystem. 43North. Tech Buffalo. UB.
                    You build, the ecosystem sees it.
                  </p>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* ────────────────────────────────────────────────────────────────
          The ask — compressed, direct.
          ──────────────────────────────────────────────────────────────── */}
      <section className="px-6 md:px-12 lg:px-20 py-24 border-t border-white/[0.06]">
        <div className="max-w-5xl">
          <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-x-16 gap-y-6">
            <Reveal>
              <p className="text-sm text-white/25">Spring 2026</p>
            </Reveal>
            <div>
              <Reveal delay={40}>
                <p className="text-3xl md:text-4xl font-bold text-white tracking-tight">
                  Starts April 7.
                </p>
                <p className="mt-4 text-sm text-white/40 max-w-md leading-relaxed">
                  Apply in 2 minutes. Free, open to everyone. You walk away with
                  a proof page that keeps working for you long after the cohort
                  ends.
                </p>
              </Reveal>
              <Reveal delay={100}>
                <div className="mt-6 flex items-center gap-6">
                  <Link
                    href={isAuthenticated ? "/dashboard" : "/apply"}
                    className="text-sm font-medium text-black bg-white px-6 py-3 rounded-md hover:bg-white/90 transition-colors"
                  >
                    {isAuthenticated ? "Dashboard" : "Apply now"}
                  </Link>
                  <Link
                    href="/builders"
                    className="text-sm text-white/35 hover:text-white/60 transition-colors"
                  >
                    See who&apos;s building
                  </Link>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* ────────────────────────────────────────────────────────────────
          Footer — minimal. Not a sitemap.
          ──────────────────────────────────────────────────────────────── */}
      <footer className="px-6 md:px-12 lg:px-20 py-10 border-t border-white/[0.04]">
        <div className="max-w-5xl flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <p className="text-xs text-white/20">
            Buffalo Projects · Buffalo, NY
          </p>
          <div className="flex flex-wrap gap-6 text-xs text-white/20">
            <Link
              href="/program"
              className="hover:text-white/40 transition-colors"
            >
              Program
            </Link>
            <Link
              href="/builders"
              className="hover:text-white/40 transition-colors"
            >
              Builders
            </Link>
            <Link
              href="/opportunities"
              className="hover:text-white/40 transition-colors"
            >
              Opportunities
            </Link>
            <Link
              href="/apply"
              className="hover:text-white/40 transition-colors"
            >
              Apply
            </Link>
            <a
              href="https://github.com/rhinehart514/Buffalo-Projects"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white/40 transition-colors"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
