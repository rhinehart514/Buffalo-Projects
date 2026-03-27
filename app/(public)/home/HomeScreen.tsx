"use client";

import gsap from "gsap";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { useAuthStore } from "@/stores/authStore";

/* ── beliefs ──────────────────────────────────── */

const BELIEFS = [
  "Building is the credential.",
  "Your work should speak before your resume does.",
  "Nobody should build alone.",
  "If you shipped it, that should count.",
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
  const router = useRouter();

  const containerRef = useRef<HTMLDivElement>(null);
  const beliefRef = useRef<HTMLParagraphElement>(null);
  const [transitioning, setTransitioning] = useState(false);

  /* ── Animate out on auth, then navigate ── */
  useEffect(() => {
    if (!isAuthenticated || transitioning) {
      return;
    }
    setTransitioning(true);

    const tl = gsap.timeline({
      onComplete: () => router.push("/dashboard"),
    });

    tl.to(containerRef.current, {
      opacity: 0,
      scale: 0.97,
      duration: 0.6,
      ease: "power2.inOut",
    });
  }, [isAuthenticated, transitioning, router]);

  /* ── GSAP entrance animations ── */
  useEffect(() => {
    if (authLoading || isAuthenticated) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let beliefInterval: ReturnType<typeof setInterval> | undefined;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        if (beliefRef.current) {
          beliefRef.current.textContent = BELIEFS[0]!;
          beliefRef.current.style.opacity = "1";
        }
        return;
      }

      /* Staggered entrance */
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
      gsap.from("[data-hero-belief]", {
        opacity: 0,
        duration: 0.8,
        delay: 0.5,
        ease: "power3.out",
      });
      gsap.from("[data-hero-ctas]", {
        opacity: 0,
        y: 16,
        duration: 0.8,
        delay: 0.65,
        ease: "power3.out",
      });
      gsap.from("[data-hero-footer]", {
        opacity: 0,
        duration: 0.8,
        delay: 0.9,
        ease: "power3.out",
      });

      /* Cycling beliefs */
      if (beliefRef.current) {
        const el = beliefRef.current;
        el.textContent = BELIEFS[0]!;
        let index = 0;

        const cycle = () => {
          index = (index + 1) % BELIEFS.length;
          gsap.to(el, {
            opacity: 0,
            y: -8,
            duration: 0.4,
            ease: "power2.in",
            onComplete: () => {
              el.textContent = BELIEFS[index]!;
              gsap.fromTo(
                el,
                { opacity: 0, y: 8 },
                { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" },
              );
            },
          });
        };

        beliefInterval = setInterval(cycle, 3000);
      }
    }, containerRef);

    return () => {
      clearInterval(beliefInterval);
      ctx.revert();
    };
  }, [authLoading, isAuthenticated]);

  if (authLoading) {
    return <div className="h-[100dvh] bg-background" />;
  }

  return (
    <div
      ref={containerRef}
      className="relative flex h-[100dvh] flex-col overflow-hidden bg-background"
    >
      <GrainOverlay />

      {/* Warm radial glow */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/3 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/[0.04] blur-[140px]" />
      </div>

      {/* Center content */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6">
        <p
          data-hero-eyebrow
          className="mb-6 font-mono text-xs uppercase tracking-[0.2em] text-primary"
        >
          Buffalo Projects
        </p>

        <h1
          data-hero-title
          className="max-w-3xl text-center font-display text-5xl font-semibold tracking-[-0.05em] text-foreground md:text-7xl lg:text-8xl"
        >
          Buffalo has builders.
          <br />
          <span className="text-primary">It&apos;s time they got seen.</span>
        </h1>

        {/* Cycling belief line */}
        <p
          ref={beliefRef}
          data-hero-belief
          className="mt-8 h-8 text-center text-base text-muted-foreground md:text-lg"
        />

        <div
          data-hero-ctas
          className="mt-10 flex flex-col items-center gap-4 sm:flex-row"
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

      {/* Bottom line */}
      <div
        data-hero-footer
        className="relative z-10 flex justify-center px-6 pb-8"
      >
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground/30">
          Rooted in Buffalo. Open to everyone.
        </p>
      </div>
    </div>
  );
}
