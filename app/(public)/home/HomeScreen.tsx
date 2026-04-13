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
    }, containerRef);

    return () => ctx.revert();
  }, [authLoading]);

  const handleGetIn = () => {
    router.push(isAuthenticated ? "/dashboard" : "/signup");
  };

  const handleMentorOrg = () => {
    if (isAuthenticated) {
      // URL param lets the layout animate the sidebar transition
      router.push("/dashboard?mode=mentor");
    } else {
      // Persist mentor mode, then sign in — they'll land in mentor view
      useAuthStore.getState().setMentorMode(true);
      router.push("/signin?redirect=/dashboard");
    }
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

      <section className="relative z-10 flex min-h-[calc(100dvh-3.5rem)] flex-col items-center justify-center px-6">
        <h1
          data-hero-title
          className="max-w-4xl text-center font-display text-4xl font-semibold tracking-[-0.04em] text-foreground sm:text-5xl md:text-7xl lg:text-8xl"
        >
          Your work is the resume.
          <br />
          <span className="text-primary">Everything else is theater.</span>
        </h1>

        <p
          data-hero-sub
          className="mt-8 text-center text-lg text-muted-foreground md:text-xl"
        >
          Log what you build. Get vouched. Get found.
        </p>

        <div data-hero-ctas className="mt-12 flex items-center gap-6">
          <button
            onClick={handleGetIn}
            className="rounded-full bg-primary px-8 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110"
          >
            Get in
          </button>

          <span className="select-none font-mono text-sm text-muted-foreground/30">
            {"//"}
          </span>

          <button
            onClick={handleMentorOrg}
            className="rounded-full border border-border px-8 py-3 text-sm font-medium text-muted-foreground transition-all hover:border-primary/40 hover:text-foreground"
          >
            I&apos;m a mentor / org
          </button>
        </div>
      </section>

      {/* Bottom line */}
      <div className="absolute bottom-0 left-0 right-0 z-10 flex justify-center px-6 pb-8">
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground/30">
          Rooted in Buffalo. Open to everyone.
        </p>
      </div>
    </div>
  );
}
