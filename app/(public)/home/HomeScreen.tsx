"use client";

import Link from "next/link";
import { useEffect } from "react";

import { useAuthStore } from "@/stores/authStore";

/**
 * Landing page — two states:
 *
 * Authenticated: redirect to dashboard (handled in useEffect)
 * New visitor: warm welcome + direct path to apply
 *
 * No showcasing, no proof page previews, no "browse builders."
 * Pre-launch, an empty community shown is worse than no community shown.
 * The landing page does ONE thing: make someone want to join.
 */

export function HomeScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const isAuthenticated = !authLoading && !!user;

  // Authenticated users go straight to dashboard
  useEffect(() => {
    if (isAuthenticated) {
      window.location.href = "/dashboard";
    }
  }, [isAuthenticated]);

  // While auth resolves or redirecting, show nothing jarring
  if (authLoading || isAuthenticated) {
    return <div className="min-h-screen bg-[#111114]" />;
  }

  return (
    <div className="bg-[#111114] text-white selection:bg-blue-400/20">

      {/* ── Full viewport. Name as texture. Pitch + apply. ─────────── */}
      <section className="min-h-[100svh] flex flex-col px-6 md:px-12 lg:px-20 relative">

        {/* Ghost name — massive, barely visible, fills the space */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden" aria-hidden="true">
          <h1 className="text-[clamp(6rem,20vw,16rem)] font-bold leading-[0.85] tracking-[-0.05em] text-white/[0.04] whitespace-nowrap select-none">
            Buffalo
            <br />
            Projects
          </h1>
        </div>

        {/* Actual content — lower third */}
        <div className="flex-1" />
        <div className="relative pb-[10vh] max-w-xl">
          <p className="text-xl md:text-2xl text-white/60 leading-relaxed">
            Five weeks building something real. A proof page that shows what you shipped — not a certificate. Free, open to everyone in Buffalo.
          </p>
          <div className="mt-8 flex items-center gap-6">
            <Link
              href="/apply"
              className="text-sm font-medium text-black bg-white px-6 py-3 rounded-md hover:bg-white/90 transition-colors"
            >
              Apply for Spring 2026
            </Link>
            <Link
              href="/program"
              className="text-sm text-white/30 hover:text-white/55 transition-colors"
            >
              How it works
            </Link>
          </div>
          <p className="mt-6 text-xs text-white/20">
            Starts April 7 · 3-5 hrs/week · Cohort 1
          </p>
        </div>
      </section>

      {/* ── What you get — three lines, not three sections ────────── */}
      <section className="px-6 md:px-12 lg:px-20 py-20 border-t border-white/[0.06]">
        <div className="max-w-3xl space-y-8">
          <div>
            <p className="text-lg font-medium text-white">A pod of builders alongside you.</p>
            <p className="mt-1 text-sm text-white/35">4-6 people working on similar things. Weekly sessions, office hours, mentors who&apos;ve done it.</p>
          </div>
          <div>
            <p className="text-lg font-medium text-white">A proof page that updates as you ship.</p>
            <p className="mt-1 text-sm text-white/35">Your milestones, your tech stack, your impact — auto-updated at buffaloprojects.com/b/you.</p>
          </div>
          <div>
            <p className="text-lg font-medium text-white">Opportunities that find you after.</p>
            <p className="mt-1 text-sm text-white/35">Internships, jobs, grants, mentorship from 43North, Tech Buffalo, UB, and the WNY ecosystem.</p>
          </div>
        </div>
      </section>

      {/* ── Two tracks — pick before you apply ────────────────────── */}
      <section className="px-6 md:px-12 lg:px-20 py-20 border-t border-white/[0.06]">
        <div className="max-w-3xl">
          <p className="text-sm text-white/25 mb-6">Two tracks</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Link href="/apply" className="group block">
              <div className="border border-white/[0.08] rounded-lg p-6 hover:border-white/[0.15] hover:bg-white/[0.02] transition-all">
                <p className="text-base font-semibold text-white">Builder</p>
                <p className="mt-2 text-sm text-white/35 leading-relaxed">
                  You have an idea. Ship it in 5 weeks and pitch at Demo Day.
                </p>
              </div>
            </Link>
            <Link href="/apply" className="group block">
              <div className="border border-white/[0.08] rounded-lg p-6 hover:border-white/[0.15] hover:bg-white/[0.02] transition-all">
                <p className="text-base font-semibold text-white">Operator</p>
                <p className="mt-2 text-sm text-white/35 leading-relaxed">
                  Build something that changes how you work. Prove the impact.
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Final CTA ────────────────────────────────────────────── */}
      <section className="px-6 md:px-12 lg:px-20 py-20 border-t border-white/[0.06]">
        <div className="max-w-3xl">
          <p className="text-2xl md:text-3xl font-bold text-white tracking-tight">
            Spring 2026 starts April 7.
          </p>
          <p className="mt-3 text-sm text-white/35">
            Free. 2 minutes to apply. You&apos;ll hear back within a week.
          </p>
          <div className="mt-6 flex items-center gap-6">
            <Link
              href="/apply"
              className="text-sm font-medium text-black bg-white px-6 py-3 rounded-md hover:bg-white/90 transition-colors"
            >
              Apply now
            </Link>
            <Link
              href="/signin"
              className="text-sm text-white/25 hover:text-white/45 transition-colors"
            >
              Already have an account? Sign in
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ───────────────────────────────────────────────── */}
      <footer className="px-6 md:px-12 lg:px-20 py-8 border-t border-white/[0.04]">
        <div className="max-w-3xl flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <p className="text-xs text-white/15">Buffalo Projects · Buffalo, NY</p>
          <div className="flex gap-6 text-xs text-white/15">
            <Link href="/program" className="hover:text-white/30 transition-colors">Program</Link>
            <Link href="/apply" className="hover:text-white/30 transition-colors">Apply</Link>
            <a href="https://github.com/rhinehart514/Buffalo-Projects" target="_blank" rel="noopener noreferrer" className="hover:text-white/30 transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
