"use client";

import Link from "next/link";
import { useEffect } from "react";

import { COHORT, COHORT_START_LABEL } from "@/constants/cohort";
import { useAuthStore } from "@/stores/authStore";

/**
 * Landing page — two states:
 *
 * Authenticated: redirect to dashboard (handled in useEffect)
 * New visitor: single continuous scroll narrative → apply
 *
 * One story: what this is → what you get → why now → apply.
 * No section borders. Spacing creates rhythm. Design system tokens only.
 */

export function HomeScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const isAuthenticated = !authLoading && !!user;

  useEffect(() => {
    if (isAuthenticated) {
      window.location.href = "/dashboard";
    }
  }, [isAuthenticated]);

  if (authLoading || isAuthenticated) {
    return <div className="min-h-screen bg-background" />;
  }

  return (
    <div className="bg-background text-foreground">
      {/* ── Hero block ─────────────────────────────────────────────── */}
      <div className="container pt-32 md:pt-40 pb-20 md:pb-28">
        <h1
          className="font-display font-semibold tracking-[-0.04em] leading-none text-foreground"
          style={{ fontSize: "clamp(2.5rem, 6vw, 4.5rem)" }}
        >
          Buffalo Projects
        </h1>
        <p className="text-xl md:text-2xl text-foreground font-sans leading-relaxed mt-6 max-w-lg">
          Build something real. Get seen for it.
        </p>
        <p className="text-sm text-muted-foreground mt-4">
          Spring 2026 · Starts {COHORT_START_LABEL}
        </p>
        <Link
          href="/signup"
          className="mt-8 inline-flex items-center bg-primary text-primary-foreground hover:bg-primary-hover transition-colors rounded-button px-6 text-sm font-medium min-h-[44px]"
        >
          {COHORT.status === "pre-launch"
            ? `Join now — starts ${COHORT_START_LABEL}`
            : COHORT.status === "active"
              ? "Cohort in progress — join the waitlist"
              : "Applications open for next cohort"}
        </Link>
        <p className="text-xs text-muted-foreground mt-12">
          Based in Buffalo, NY · First cohort starts {COHORT_START_LABEL}
        </p>
      </div>

      {/* ── Narrative flow block ───────────────────────────────────── */}
      <div className="container pb-20 md:pb-28">
        <div className="max-w-2xl space-y-6 font-sans text-base leading-relaxed">
          <p className="text-foreground">
            Five weeks. A project that matters to you. A group of builders
            working on their own things alongside you.
          </p>
          <p className="text-muted-foreground">
            At the end, you have a proof page — not a certificate. A live page
            at buffaloprojects.com/b/you that shows what you actually shipped,
            updated as you go. Something you can send to anyone who asks what
            you&apos;ve been working on.
          </p>
          <Link
            href="/builders"
            className="inline-flex text-sm text-primary hover:text-primary/80 transition-colors"
          >
            See what a proof page looks like →
          </Link>
          <p className="text-foreground">
            Two tracks: build a product or prove your impact.
          </p>
          <p className="text-muted-foreground">
            Both are five weeks. Both end with something real. The difference is
            what you&apos;re building toward — a product you can ship, or a
            project that changes how you work.
          </p>
          <p className="text-muted-foreground">
            After the program, you stay connected. The ecosystem — the people,
            the organizations, the opportunities — can see what you built. Real
            connections because of real work.
          </p>
          <p className="text-foreground">
            Free. No application fee. No experience required.
          </p>
        </div>
      </div>

      {/* ── Final CTA block ────────────────────────────────────────── */}
      <div className="container pb-20 md:pb-28">
        <h2
          className="font-display font-semibold text-foreground"
          style={{ fontSize: "clamp(2rem, 4.5vw, 3.5rem)" }}
        >
          {COHORT_START_LABEL} is the start.
        </h2>
        <p className="text-sm text-muted-foreground mt-4">
          Free. Takes 2 minutes to sign up.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <Link
            href="/signup"
            className="inline-flex items-center bg-primary text-primary-foreground hover:bg-primary-hover transition-colors rounded-button px-6 text-sm font-medium min-h-[44px]"
          >
            {COHORT.status === "pre-launch"
              ? `Join now — starts ${COHORT_START_LABEL}`
              : COHORT.status === "active"
                ? "Cohort in progress — join the waitlist"
                : "Applications open for next cohort"}
          </Link>
          <Link
            href="/signin"
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Already have an account? Sign in
          </Link>
        </div>
      </div>

      {/* ── Footer ─────────────────────────────────────────────────── */}
      <div className="container pb-8 pt-16">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <p className="text-xs text-muted-foreground">Buffalo Projects</p>
          <div className="flex gap-6 text-xs text-muted-foreground">
            <Link
              href="/program"
              className="hover:text-foreground transition-colors"
            >
              Program
            </Link>
            <Link
              href="/signup"
              className="hover:text-foreground transition-colors"
            >
              Join
            </Link>
            <a
              href="https://github.com/rhinehart514/Buffalo-Projects"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              GitHub
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
