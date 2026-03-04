"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuthStore } from "@/stores/authStore";

const KICKOFF = new Date("2026-03-22T10:00:00-05:00");

function daysUntil(target: Date): number {
  const now = new Date();
  const diff = target.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export function DashboardScreen() {
  const { user, loading } = useAuthStore();
  const [days, setDays] = useState(daysUntil(KICKOFF));
  const kickoffPassed = days === 0;

  useEffect(() => {
    const interval = setInterval(() => setDays(daysUntil(KICKOFF)), 60_000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090b]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-blue-400" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-6">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-white">Sign in required</h1>
          <p className="mt-3 text-sm text-white/40">
            You need to be signed in to access your dashboard.
          </p>
          <Link
            href="/signin"
            className="mt-6 inline-block rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  const displayName =
    user.displayName || user.email?.split("@")[0] || "Builder";

  return (
    <div className="min-h-screen bg-[#09090b] text-white selection:bg-blue-400/20">
      {/* Nav */}
      <nav className="border-b border-white/[0.06] px-6 md:px-12 py-5 flex items-center justify-between">
        <Link
          href="/"
          className="text-sm font-mono text-white/30 tracking-wider hover:text-white/50 transition-colors"
        >
          Buffalo Projects
        </Link>
        <div className="flex items-center gap-4">
          <span className="text-sm text-white/40">{user.email}</span>
        </div>
      </nav>

      <div className="px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-3xl">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70 mb-4">
          Cohort 1 · Spring 2026
        </p>

        <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-white">
          Hey, {displayName}.
        </h1>

        {!kickoffPassed ? (
          <>
            <p className="mt-6 text-base md:text-lg text-white/40 leading-relaxed">
              The cohort kicks off on{" "}
              <span className="text-white font-medium">March 22</span>.
              {days > 0 && (
                <>
                  {" "}
                  That&rsquo;s{" "}
                  <span className="text-blue-400 font-medium">
                    {days} day{days !== 1 ? "s" : ""}
                  </span>{" "}
                  from now.
                </>
              )}
            </p>

            <div className="mt-10 space-y-4">
              <h2 className="text-sm font-mono text-white/25 uppercase tracking-wider">
                While you wait
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Link
                  href="/curriculum/builder"
                  className="group block rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 hover:border-blue-500/30 hover:bg-blue-500/[0.04] transition-all"
                >
                  <p className="text-xs font-mono text-blue-400/70 mb-2">
                    Builder Track
                  </p>
                  <p className="text-sm text-white/60 group-hover:text-white/80 transition-colors">
                    Ship a product, get early users, present at Demo Day.
                  </p>
                </Link>

                <Link
                  href="/curriculum/operator"
                  className="group block rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 hover:border-blue-500/30 hover:bg-blue-500/[0.04] transition-all"
                >
                  <p className="text-xs font-mono text-blue-400/70 mb-2">
                    Operator Track
                  </p>
                  <p className="text-sm text-white/60 group-hover:text-white/80 transition-colors">
                    Vibe coding, agents, automation. Build a portfolio project.
                  </p>
                </Link>
              </div>

              <Link
                href="/curriculum"
                className="inline-flex items-center gap-2 mt-4 text-sm text-white/40 hover:text-blue-400 transition-colors"
              >
                Full curriculum
                <span>→</span>
              </Link>
            </div>
          </>
        ) : (
          <p className="mt-6 text-base md:text-lg text-white/40 leading-relaxed">
            The cohort is underway. More features coming here soon — workspace,
            pods, and weekly milestones.
          </p>
        )}

        {/* Timeline */}
        <div className="mt-16 border-t border-white/[0.06] pt-10">
          <h2 className="text-sm font-mono text-white/25 uppercase tracking-wider mb-6">
            Key dates
          </h2>
          <div className="space-y-4">
            {[
              { date: "Mar 13", label: "Info session" },
              { date: "Mar 14", label: "Applications close" },
              { date: "Mar 17", label: "Pods assigned" },
              { date: "Mar 22", label: "Kickoff", highlight: true },
              { date: "Apr 26", label: "Demo Day", highlight: true },
            ].map((item) => (
              <div key={item.date} className="flex items-baseline gap-5">
                <span
                  className={`text-lg font-bold w-20 shrink-0 ${
                    item.highlight ? "text-white" : "text-white/15"
                  }`}
                >
                  {item.date}
                </span>
                <span
                  className={`text-sm ${
                    item.highlight ? "text-blue-400" : "text-white/30"
                  }`}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
