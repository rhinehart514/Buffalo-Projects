"use client";

import gsap from "gsap";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useAuthStore } from "@/stores/authStore";

/* ── grain SVG (inline, ~200 bytes) ───────────── */

function GrainOverlay() {
  return (
    <svg className="pointer-events-none fixed inset-0 z-50 h-full w-full opacity-[0.03]">
      <filter id="grain">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.8"
          numOctaves="4"
          stitchTiles="stitch"
        />
      </filter>
      <rect width="100%" height="100%" filter="url(#grain)" />
    </svg>
  );
}

/* ── fake builder page for the product visual ── */

function ProductMockup() {
  return (
    <div className="mx-auto mt-16 w-full max-w-4xl px-4">
      <div className="overflow-hidden rounded-xl border border-border bg-[#151413] shadow-2xl shadow-black/50">
        {/* Browser chrome */}
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <div className="h-2.5 w-2.5 rounded-full bg-[#ef4444]/60" />
          <div className="h-2.5 w-2.5 rounded-full bg-[#eab308]/60" />
          <div className="h-2.5 w-2.5 rounded-full bg-[#22c55e]/60" />
          <div className="ml-3 flex-1 rounded-md bg-[rgba(240,237,230,0.05)] px-3 py-1">
            <span className="font-mono text-[11px] text-[#6b6862]">
              buffaloprojects.com/b/
              <span className="text-[#a8a49c]">your-handle</span>
            </span>
          </div>
        </div>

        {/* Mock builder page content */}
        <div className="p-6 sm:p-8">
          {/* Header row */}
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 flex-shrink-0 rounded-full bg-[rgba(99,102,241,0.15)]" />
            <div className="flex-1">
              <div className="h-5 w-36 rounded bg-[rgba(240,237,230,0.12)]" />
              <div className="mt-2 h-3 w-52 rounded bg-[rgba(240,237,230,0.06)]" />
            </div>
            <div className="rounded-full bg-[rgba(99,102,241,0.10)] px-3 py-1">
              <span className="text-xs font-medium text-[#6366f1]">
                3 vouches
              </span>
            </div>
          </div>

          {/* Language bar */}
          <div className="mt-6 flex h-2 overflow-hidden rounded-full">
            <div className="w-[45%] bg-[#6366f1]" />
            <div className="w-[25%] bg-[#22c55e]" />
            <div className="w-[15%] bg-[#eab308]" />
            <div className="w-[15%] bg-[rgba(240,237,230,0.08)]" />
          </div>

          {/* Project cards */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {[
              { name: "campus-events-app", lang: "TypeScript", commits: 47 },
              { name: "nonprofit-dashboard", lang: "React", commits: 23 },
            ].map((p) => (
              <div
                key={p.name}
                className="rounded-lg border border-border bg-[rgba(240,237,230,0.02)] p-4"
              >
                <div className="font-mono text-sm text-[#f0ede6]">{p.name}</div>
                <div className="mt-2 flex items-center gap-3 text-xs text-[#6b6862]">
                  <span className="flex items-center gap-1">
                    <span className="inline-block h-2 w-2 rounded-full bg-[#6366f1]" />
                    {p.lang}
                  </span>
                  <span>{p.commits} commits</span>
                </div>
              </div>
            ))}
          </div>

          {/* Activity streak row */}
          <div className="mt-6 flex items-center gap-1">
            {[0, 1, 0, 2, 3, 2, 1, 0, 1, 3, 4, 2, 1, 0].map((level, i) => {
              const opacities = [0.04, 0.2, 0.4, 0.6, 0.85] as const;
              return (
                <div
                  key={i}
                  className="h-3 flex-1 rounded-sm"
                  style={{
                    backgroundColor:
                      level === 0
                        ? "rgba(240,237,230,0.04)"
                        : `rgba(34,197,94,${opacities[level]})`,
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── value prop block ─────────────────────────── */

function ValueProp({ headline, body }: { headline: string; body: string }) {
  return (
    <div data-value-prop className="text-center">
      <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        {headline}
      </h2>
      <p className="mx-auto mt-3 max-w-xl text-lg text-muted-foreground">
        {body}
      </p>
    </div>
  );
}

/* ── page ─────────────────────────────────────── */

export function HomeScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const router = useRouter();
  const isAuthenticated = !authLoading && !!user;
  const containerRef = useRef<HTMLDivElement>(null);

  /* ── GSAP entrance animations ── */
  useEffect(() => {
    if (authLoading) {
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
        y: 24,
        duration: 0.8,
        delay: 0.15,
        ease: "power3.out",
      });
      gsap.from("[data-hero-sub]", {
        opacity: 0,
        y: 12,
        duration: 0.8,
        delay: 0.35,
        ease: "power3.out",
      });
      gsap.from("[data-hero-ctas]", {
        opacity: 0,
        y: 16,
        duration: 0.8,
        delay: 0.55,
        ease: "power3.out",
      });
      gsap.from("[data-hero-mockup]", {
        opacity: 0,
        y: 32,
        scale: 0.98,
        duration: 1,
        delay: 0.75,
        ease: "power3.out",
      });
    }, containerRef);

    return () => ctx.revert();
  }, [authLoading]);

  const handleGetIn = () => {
    router.push(isAuthenticated ? "/dashboard" : "/signup");
  };

  if (authLoading) {
    return <div className="min-h-screen bg-background" />;
  }

  return (
    <div ref={containerRef} className="relative bg-background">
      <GrainOverlay />

      {/* Warm radial glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/3 top-1/4 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/[0.04] blur-[140px]" />
      </div>

      {/* ── Section 1: Hero ── */}
      <section className="relative z-10 flex min-h-[calc(100dvh-3.5rem)] flex-col items-center justify-center px-6">
        <h1
          data-hero-title
          className="max-w-4xl text-center font-display text-4xl font-semibold tracking-[-0.04em] text-foreground sm:text-5xl md:text-7xl lg:text-8xl"
        >
          You built something real.
          <br />
          <span className="text-primary">Make it count.</span>
        </h1>

        <p
          data-hero-sub
          className="mt-8 max-w-2xl text-center text-lg text-muted-foreground md:text-xl"
        >
          Connect what you build. Get vouched by peers. Access opportunities
          you&apos;d never find cold.
        </p>

        <div data-hero-ctas className="mt-12">
          <button
            onClick={handleGetIn}
            className="rounded-full bg-primary px-8 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110"
          >
            Get in
          </button>
        </div>

        <div data-hero-mockup>
          <ProductMockup />
        </div>
      </section>

      {/* ── Section 2: Value props ── */}
      <section className="relative z-10 mx-auto max-w-3xl space-y-20 px-6 py-32">
        <ValueProp
          headline="Your work becomes a live page."
          body="Connect GitHub, link projects, or log what you build. Your page updates as you ship. No portfolio rebuilds."
        />
        <ValueProp
          headline="Peers back your work."
          body="Specific vouches from people who saw what you built. Not generic endorsements — real proof from real people."
        />
        <ValueProp
          headline="Opportunities come to you."
          body="Internships, grants, jobs, and collabs filtered by what you've actually done. Not another board you spray into."
        />
      </section>

      {/* ── Section 3: Closing CTA ── */}
      <section className="relative z-10 flex flex-col items-center px-6 pb-24 pt-8">
        <button
          onClick={handleGetIn}
          className="rounded-full bg-primary px-8 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110"
        >
          Get in
        </button>
        <p className="mt-6 font-mono text-xs uppercase tracking-wider text-muted-foreground/40">
          Free. Open source. Built in Buffalo.
        </p>
      </section>
    </div>
  );
}
