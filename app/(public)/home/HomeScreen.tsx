"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { useAuthStore } from "@/stores/authStore";

gsap.registerPlugin(ScrollTrigger);

/* ── beliefs ──────────────────────────────────── */

const BELIEFS = [
  { text: "Building", emphasis: true, rest: " is the credential." },
  {
    text: "Your work should speak ",
    emphasis: false,
    rest: "before",
    restEmphasis: true,
    tail: " your resume does.",
  },
  { text: "Nobody", emphasis: true, rest: " should build alone." },
  {
    text: "If you shipped it, ",
    emphasis: false,
    rest: "that should count",
    restEmphasis: true,
    tail: ".",
  },
  {
    text: "The people who ",
    emphasis: false,
    rest: "witnessed",
    restEmphasis: true,
    tail: " your work are the only references that matter.",
  },
];

/* ── roles ────────────────────────────────────── */

const ROLES = [
  {
    title: "Builders",
    desc: "You\u2019re making something. Sign up and get your project page.",
    href: "/signup",
    cta: "Sign up",
    primary: true,
  },
  {
    title: "Mentors",
    desc: "Guide a builder. Your mentorship shows up on their page.",
    href: "/mentor",
    cta: "Get involved",
    primary: false,
  },
  {
    title: "Organizations",
    desc: "Post opportunities. Connect with people shipping real work.",
    href: "/for-organizations",
    cta: "Get involved",
    primary: false,
  },
];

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

/* ── page ─────────────────────────────────────── */

export function HomeScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const isAuthenticated = !authLoading && !!user;

  const containerRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const beliefsRef = useRef<HTMLDivElement>(null);
  const cohortRef = useRef<HTMLDivElement>(null);
  const rolesRef = useRef<HTMLDivElement>(null);
  const closerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isAuthenticated) {
      window.location.href = "/dashboard";
    }
  }, [isAuthenticated]);

  /* ── GSAP animations ── */
  useEffect(() => {
    if (authLoading || isAuthenticated) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const ctx = gsap.context(() => {
      /* Hero entrance */
      if (!prefersReducedMotion) {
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
          delay: 0.2,
          ease: "power3.out",
        });
        gsap.from("[data-hero-sub]", {
          opacity: 0,
          y: 20,
          duration: 0.8,
          delay: 0.35,
          ease: "power3.out",
        });
        gsap.from("[data-hero-ctas]", {
          opacity: 0,
          y: 16,
          duration: 0.8,
          delay: 0.5,
          ease: "power3.out",
        });
        gsap.from("[data-scroll-hint]", {
          opacity: 0,
          duration: 0.8,
          delay: 1.2,
        });

        /* Hero fade on scroll */
        gsap.to(heroRef.current, {
          opacity: 0,
          y: 60,
          ease: "none",
          scrollTrigger: {
            trigger: heroRef.current,
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        });
      }

      /* Pinned beliefs section */
      if (beliefsRef.current) {
        const beliefLines =
          beliefsRef.current.querySelectorAll("[data-belief]");

        if (!prefersReducedMotion && beliefLines.length > 0) {
          /* Pin the section while beliefs reveal */
          const scrollPerBelief = 45; // % of viewport per belief
          const totalScroll = beliefLines.length * scrollPerBelief;

          ScrollTrigger.create({
            trigger: beliefsRef.current,
            start: "top top",
            end: `+=${totalScroll}%`,
            pin: true,
            pinSpacing: true,
          });

          /* Reveal each belief line sequentially */
          beliefLines.forEach((line, i) => {
            const revealStart = (i / beliefLines.length) * 100;
            const revealEnd = ((i + 0.6) / beliefLines.length) * 100;

            gsap.fromTo(
              line,
              { opacity: 0, y: 30 },
              {
                opacity: 1,
                y: 0,
                duration: 0.3,
                ease: "power3.out",
                scrollTrigger: {
                  trigger: beliefsRef.current,
                  start: `${revealStart}% top`,
                  end: `${revealEnd}% top`,
                  scrub: true,
                },
              },
            );

            /* Dim previous beliefs */
            if (i > 0 && beliefLines[i - 1]) {
              gsap.to(beliefLines[i - 1]!, {
                opacity: 0.25,
                scrollTrigger: {
                  trigger: beliefsRef.current,
                  start: `${revealStart}% top`,
                  end: `${((i + 0.4) / beliefLines.length) * 100}% top`,
                  scrub: true,
                },
              });
            }
          });
        } else {
          /* Reduced motion: show all beliefs immediately */
          beliefLines.forEach((line) => {
            (line as HTMLElement).style.opacity = "1";
          });
        }
      }

      /* Fade-up reveals for remaining sections */
      if (!prefersReducedMotion) {
        [cohortRef, rolesRef, closerRef].forEach((ref) => {
          if (!ref.current) {
            return;
          }
          const children = ref.current.querySelectorAll("[data-reveal]");
          children.forEach((el, i) => {
            gsap.from(el, {
              opacity: 0,
              y: 24,
              duration: 0.7,
              delay: i * 0.08,
              ease: "power3.out",
              scrollTrigger: {
                trigger: el,
                start: "top 88%",
                toggleActions: "play none none none",
              },
            });
          });
        });
      }
    }, containerRef);

    return () => ctx.revert();
  }, [authLoading, isAuthenticated]);

  if (authLoading || isAuthenticated) {
    return <div className="min-h-screen bg-background" />;
  }

  return (
    <div ref={containerRef} className="bg-background">
      <GrainOverlay />

      {/* ═══ HERO ═══ */}
      <div
        ref={heroRef}
        className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden px-6"
      >
        {/* Warm radial glow — off-center */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/3 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/[0.04] blur-[140px]" />
        </div>

        <div className="relative w-full max-w-3xl text-center">
          <p
            data-hero-eyebrow
            className="mb-6 font-mono text-xs uppercase tracking-[0.2em] text-primary"
          >
            Buffalo Projects
          </p>

          <h1
            data-hero-title
            className="font-display text-5xl font-semibold tracking-[-0.05em] text-foreground md:text-7xl lg:text-8xl"
          >
            Buffalo has builders.
            <br />
            <span className="text-primary">It&apos;s time they got seen.</span>
          </h1>

          <p
            data-hero-sub
            className="mx-auto mt-8 max-w-md text-base leading-relaxed text-muted-foreground md:text-lg"
          >
            A community project to build a builder culture &mdash; starting with
            Cohort&nbsp;1.
          </p>

          <div
            data-hero-ctas
            className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
          >
            <Link
              href="/signup"
              className="inline-flex items-center rounded-full bg-primary px-8 py-3 text-sm font-medium text-foreground no-underline transition-all hover:brightness-110"
            >
              Sign up for Cohort 1
            </Link>
            <Link
              href="/for-organizations"
              className="text-sm text-muted-foreground no-underline transition-colors hover:text-foreground"
            >
              Get involved &rarr;
            </Link>
          </div>
        </div>

        {/* Scroll hint */}
        <div
          data-scroll-hint
          className="absolute bottom-8 left-1/2 -translate-x-1/2"
        >
          <div className="flex h-8 w-5 items-start justify-center rounded-full border-2 border-muted-foreground/20 p-1">
            <div className="h-1.5 w-1 animate-bounce rounded-full bg-muted-foreground/40" />
          </div>
        </div>
      </div>

      {/* ═══ BELIEFS (pinned) ═══ */}
      <div
        ref={beliefsRef}
        className="relative flex min-h-screen items-center justify-center px-6"
      >
        <div className="w-full max-w-2xl space-y-6">
          {BELIEFS.map((b, i) => (
            <div
              key={i}
              data-belief
              className="border-b border-border/50 py-5 font-display text-2xl font-medium tracking-[-0.02em] text-foreground/70 md:text-3xl lg:text-4xl"
              style={{ opacity: 0 }}
            >
              {b.emphasis ? (
                <>
                  <span className="text-primary">{b.text}</span>
                  {b.rest}
                </>
              ) : (
                <>
                  {b.text}
                  {b.restEmphasis ? (
                    <span className="text-primary">{b.rest}</span>
                  ) : (
                    b.rest
                  )}
                  {"tail" in b ? b.tail : ""}
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ═══ COHORT 1 ═══ */}
      <section ref={cohortRef} className="px-6 py-24 md:py-32">
        <div className="mx-auto max-w-2xl">
          <p
            data-reveal
            className="mb-4 font-mono text-[10px] uppercase tracking-[0.2em] text-primary/60"
          >
            Cohort 1
          </p>
          <h2
            data-reveal
            className="font-display text-3xl font-semibold tracking-[-0.03em] text-foreground md:text-4xl"
          >
            We&apos;re looking for people who believe&nbsp;this.
          </h2>
          <p
            data-reveal
            className="mt-6 text-base leading-relaxed text-muted-foreground"
          >
            A small group. Five weeks. Ship something real and walk away with
            proof &mdash; a project page that shows what you built, verified by
            people who watched you do&nbsp;it.
          </p>
          <p
            data-reveal
            className="mt-4 text-base leading-relaxed text-muted-foreground"
          >
            Builders, mentors, and organizations &mdash; everyone plays a role.
            This is the first one. We&apos;re building it&nbsp;together.
          </p>

          {/* Cohort stats */}
          <div
            data-reveal
            className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4"
          >
            {[
              { n: "5", label: "weeks" },
              { n: "~20", label: "builders" },
              { n: "1", label: "demo day" },
              { n: "$0", label: "cost" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg border border-border/50 px-4 py-4"
              >
                <p className="font-display text-2xl font-semibold text-primary/70">
                  {stat.n}
                </p>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground/50">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ ROLES ═══ */}
      <section ref={rolesRef} className="px-6 py-24 md:py-32">
        <div className="mx-auto max-w-2xl">
          <p
            data-reveal
            className="mb-4 font-mono text-[10px] uppercase tracking-[0.2em] text-primary/60"
          >
            Be part of it
          </p>
          <h2
            data-reveal
            className="mb-10 font-display text-2xl font-semibold tracking-[-0.03em] text-foreground md:text-3xl"
          >
            There&apos;s a role for everyone.
          </h2>

          <div className="space-y-4">
            {ROLES.map((role) => (
              <Link
                key={role.title}
                href={role.href}
                data-reveal
                className="group flex items-center justify-between rounded-xl border border-border/50 px-6 py-5 no-underline transition-all hover:border-primary/30"
              >
                <div>
                  <p className="text-base font-semibold text-foreground">
                    {role.title}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground/60">
                    {role.desc}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                  {role.cta} &rarr;
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ CLOSER ═══ */}
      <section ref={closerRef} className="px-6 py-24 text-center md:py-32">
        <div className="mx-auto max-w-2xl">
          <h2
            data-reveal
            className="font-display text-3xl font-semibold tracking-[-0.04em] text-foreground md:text-5xl"
          >
            Buffalo has builders.
          </h2>
          <p data-reveal className="mt-4 text-base text-muted-foreground">
            A community project. No investors. No fees. No&nbsp;catch.
          </p>
          <div data-reveal className="mt-8">
            <Link
              href="/signup"
              className="inline-flex items-center rounded-full bg-primary px-8 py-3 text-sm font-medium text-foreground no-underline transition-all hover:brightness-110"
            >
              Sign up for Cohort 1
            </Link>
          </div>
        </div>
      </section>

      {/* ═══ FOOTER ═══ */}
      <footer className="border-t border-border/30 px-6 py-12">
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-6 sm:flex-row sm:justify-between">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground/30">
            Rooted in Buffalo. Open to everyone.
          </p>
          <nav className="flex gap-6" aria-label="Footer">
            <Link
              href="/builders"
              className="text-xs text-muted-foreground/30 no-underline transition-colors hover:text-foreground"
            >
              Builders
            </Link>
            <Link
              href="/for-organizations"
              className="text-xs text-muted-foreground/30 no-underline transition-colors hover:text-foreground"
            >
              Organizations
            </Link>
            <Link
              href="/mentor"
              className="text-xs text-muted-foreground/30 no-underline transition-colors hover:text-foreground"
            >
              Mentors
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
