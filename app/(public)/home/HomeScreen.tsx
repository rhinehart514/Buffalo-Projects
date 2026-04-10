"use client";

import gsap from "gsap";
import Link from "next/link";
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

/* ── how-it-works steps ──────────────────────────── */

const STEPS = [
  {
    number: "01",
    title: "Log your work",
    description:
      "Add milestones as you build. Projects, launches, wins, lessons. Your page grows with you.",
  },
  {
    number: "02",
    title: "Get witnessed",
    description:
      "Invite collaborators, clients, or anyone who saw the work to vouch for it. Real people, real context.",
  },
  {
    number: "03",
    title: "Get discovered",
    description:
      "Your page becomes a living portfolio. Founders, hiring managers, and collaborators find you by what you've shipped.",
  },
];

/* ── audience personas ───────────────────────────── */

const AUDIENCES = [
  {
    label: "Builders",
    detail: "Side projects, open source, indie products.",
  },
  {
    label: "Founders",
    detail: "Traction speaks louder than pitch decks.",
  },
  {
    label: "Operators",
    detail: "The work you do inside companies deserves a record.",
  },
  {
    label: "Creatives",
    detail: "Design, writing, film, music. If you made it, log it.",
  },
];

/* ── page ─────────────────────────────────────── */

export function HomeScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const isAuthenticated = !authLoading && !!user;

  const containerRef = useRef<HTMLDivElement>(null);

  /* ── GSAP entrance animations ── */
  useEffect(() => {
    if (authLoading) {return;}

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {return;}

      /* Hero stagger */
      gsap.from("[data-hero-eyebrow]", {
        opacity: 0,
        y: 16,
        duration: 0.8,
        delay: 0.1,
        ease: "power3.out",
      });
      gsap.from("[data-hero-title]", {
        opacity: 0,
        y: 24,
        duration: 0.8,
        delay: 0.25,
        ease: "power3.out",
      });
      gsap.from("[data-hero-mechanism]", {
        opacity: 0,
        y: 12,
        duration: 0.8,
        delay: 0.45,
        ease: "power3.out",
      });
      gsap.from("[data-hero-ctas]", {
        opacity: 0,
        y: 16,
        duration: 0.8,
        delay: 0.6,
        ease: "power3.out",
      });

      /* Scroll-triggered sections */
      gsap.from("[data-steps] > *", {
        opacity: 0,
        y: 32,
        duration: 0.6,
        stagger: 0.15,
        delay: 0.9,
        ease: "power3.out",
      });
      gsap.from("[data-audiences] > *", {
        opacity: 0,
        y: 24,
        duration: 0.5,
        stagger: 0.1,
        delay: 1.2,
        ease: "power3.out",
      });
      gsap.from("[data-proof]", {
        opacity: 0,
        y: 20,
        duration: 0.6,
        delay: 1.4,
        ease: "power3.out",
      });
      gsap.from("[data-final-cta]", {
        opacity: 0,
        y: 20,
        duration: 0.6,
        delay: 1.6,
        ease: "power3.out",
      });
    }, containerRef);

    return () => ctx.revert();
  }, [authLoading]);

  if (authLoading) {
    return <div className="min-h-screen bg-background" />;
  }

  const ctaHref = isAuthenticated ? "/dashboard" : "/signup";
  const ctaLabel = isAuthenticated
    ? "Go to dashboard"
    : "Start your page \u2014 free";

  return (
    <div ref={containerRef} className="relative bg-background">
      <GrainOverlay />

      {/* Warm radial glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/3 top-1/4 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/[0.04] blur-[140px]" />
      </div>

      {/* ─── 1. Hero ─── */}
      <section className="relative z-10 flex min-h-[calc(100dvh-7rem)] flex-col items-center justify-center px-6 py-24">
        <p
          data-hero-eyebrow
          className="mb-6 font-mono text-xs uppercase tracking-[0.3em] text-primary/70"
        >
          Buffalo Projects
        </p>

        <h1
          data-hero-title
          className="max-w-4xl text-center font-display text-4xl font-semibold tracking-[-0.04em] text-foreground sm:text-5xl md:text-7xl lg:text-8xl"
        >
          Your work is the resume.
          <br />
          <span className="text-primary">Everything else is theater.</span>
        </h1>

        <p
          data-hero-mechanism
          className="mt-8 max-w-xl text-center text-lg text-muted-foreground md:text-xl"
        >
          Log what you build. Get people to vouch for it. Get found.
        </p>

        <div
          data-hero-ctas
          className="mt-10 flex flex-col items-center gap-4 sm:flex-row"
        >
          <Link
            href={ctaHref}
            className="inline-flex items-center rounded-full bg-primary px-8 py-3 text-sm font-medium text-foreground no-underline transition-all hover:brightness-110"
          >
            {ctaLabel}
          </Link>
          <Link
            href="/opportunities"
            className="text-sm text-muted-foreground no-underline transition-colors hover:text-foreground"
          >
            Browse opportunities &rarr;
          </Link>
        </div>
      </section>

      {/* ─── 2. How it works ─── */}
      <section className="relative z-10 border-t border-border/40 px-6 py-24">
        <div className="mx-auto max-w-5xl">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
            How it works
          </p>
          <div
            data-steps
            className="mt-12 grid gap-12 md:grid-cols-3 md:gap-8"
          >
            {STEPS.map((step) => (
              <div key={step.number}>
                <span className="font-mono text-sm text-primary/50">
                  {step.number}
                </span>
                <h3 className="mt-2 font-display text-2xl font-semibold tracking-tight text-foreground">
                  {step.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 3. Who it's for ─── */}
      <section className="relative z-10 border-t border-border/40 px-6 py-24">
        <div className="mx-auto max-w-5xl">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
            Who it&apos;s for
          </p>
          <p className="max-w-2xl text-lg text-muted-foreground">
            Anyone who ships. If your best credential is the thing you made, not
            where you went to school, this is your page.
          </p>
          <div
            data-audiences
            className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4"
          >
            {AUDIENCES.map((a) => (
              <div
                key={a.label}
                className="rounded-xl border border-border/50 bg-card/50 px-6 py-5"
              >
                <h4 className="font-display text-base font-semibold text-foreground">
                  {a.label}
                </h4>
                <p className="mt-2 text-sm text-muted-foreground">
                  {a.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 4. Social proof (placeholder) ─── */}
      <section
        data-proof
        className="relative z-10 border-t border-border/40 px-6 py-24"
      >
        <div className="mx-auto max-w-5xl text-center">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
            From the community
          </p>
          <div className="mx-auto mt-12 grid max-w-3xl gap-8 md:grid-cols-2">
            <blockquote className="rounded-xl border border-border/50 bg-card/50 px-6 py-6 text-left">
              <p className="text-sm italic leading-relaxed text-muted-foreground">
                &ldquo;I&apos;ve been building for years and had nothing to
                point to. Now I have a page that actually shows what I&apos;ve
                done.&rdquo;
              </p>
              <footer className="mt-4 text-xs text-muted-foreground/70">
                &mdash; Early builder
              </footer>
            </blockquote>
            <blockquote className="rounded-xl border border-border/50 bg-card/50 px-6 py-6 text-left">
              <p className="text-sm italic leading-relaxed text-muted-foreground">
                &ldquo;Vouches from real collaborators say more than any
                recommendation letter.&rdquo;
              </p>
              <footer className="mt-4 text-xs text-muted-foreground/70">
                &mdash; Early builder
              </footer>
            </blockquote>
          </div>
        </div>
      </section>

      {/* ─── 5. Final CTA ─── */}
      <section
        data-final-cta
        className="relative z-10 border-t border-border/40 px-6 py-24"
      >
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground md:text-5xl">
            Your work is the resume.
            <br />
            <span className="text-primary">Start building yours.</span>
          </h2>
          <div className="mt-10">
            <Link
              href={ctaHref}
              className="inline-flex items-center rounded-full bg-primary px-8 py-3 text-sm font-medium text-foreground no-underline transition-all hover:brightness-110"
            >
              {ctaLabel}
            </Link>
          </div>
        </div>
      </section>

      {/* Bottom line */}
      <div className="relative z-10 flex justify-center px-6 pb-8 pt-4">
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground/30">
          Rooted in Buffalo. Open to everyone.
        </p>
      </div>
    </div>
  );
}
