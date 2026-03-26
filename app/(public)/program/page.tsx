import type { Metadata } from "next";
import Link from "next/link";

import { CurriculumSection } from "./CurriculumSection";

import {
  COHORT,
  COHORT_START_LABEL,
  COHORT_START_SHORT,
} from "@/constants/cohort";

export const metadata: Metadata = {
  title: "Program — Buffalo Projects",
  description:
    "Five weeks. One project. A cohort of builders pushing you forward. Ship milestones and build a living project page — not a certificate. Free, hybrid, starts Spring 2026.",
  openGraph: {
    title: "Program — Buffalo Projects",
    description:
      "Five weeks. One project. A cohort of builders pushing you forward. Ship milestones and build a living project page — not a certificate.",
    url: "https://buffaloprojects.com/program",
    siteName: "Buffalo Projects",
    type: "website",
  },
};

const LAYERS = [
  {
    label: "Weekly Sessions",
    desc: "The whole cohort meets once a week via Zoom. You share what you shipped, what broke, and what you learned.",
  },
  {
    label: "Pods",
    desc: "Small groups of 4-6 builders. Your accountability crew for the full 5 weeks.",
  },
  {
    label: "Office Hours",
    desc: "Daily drop-in sessions. Show up when you're stuck.",
  },
  {
    label: "Mentors",
    desc: "Opt-in sessions on niche topics with people who've done it. Practical feedback, not lectures.",
  },
];

export default function ProgramPage() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20">
      {/* Hero */}
      <section className="px-6 pb-16 pt-32 md:px-12 lg:px-20">
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
          {COHORT.name} cohort — starts {COHORT_START_LABEL}
        </p>
        <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight md:text-6xl">
          The program is free.
          <br />
          <span className="text-muted-foreground">
            The momentum isn&apos;t optional.
          </span>
        </h1>
        <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
          Five weeks. One project. A cohort of builders pushing you forward.
          Over 5 weeks, you ship milestones and build a living project page that
          shows what you built — not a certificate.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-medium text-primary-foreground transition-all hover:bg-primary-hover"
          >
            Start your project page &rarr;
          </Link>
          <Link
            href="/signup"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground/80"
          >
            Or create an account first
          </Link>
        </div>
      </section>

      {/* Program details */}
      <section className="border-t border-border px-6 py-16 md:px-12 lg:px-20">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 max-w-4xl">
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1">
              Starts
            </p>
            <p className="text-lg font-bold text-foreground">
              {COHORT_START_SHORT}
            </p>
            <p className="text-[10px] text-muted-foreground">{COHORT.name}</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1">
              Cost
            </p>
            <p className="text-lg font-bold text-foreground">Free</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1">
              Duration
            </p>
            <p className="text-lg font-bold text-foreground">5 weeks</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1">
              Time
            </p>
            <p className="text-lg font-bold text-foreground">3-5 hrs/wk</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1">
              Format
            </p>
            <p className="text-lg font-bold text-foreground">Hybrid</p>
            <p className="text-[10px] text-muted-foreground">Zoom + async</p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-border px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <p className="mb-10 font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
          How it works
        </p>
        <div className="max-w-2xl space-y-0">
          {LAYERS.map((layer, i) => (
            <div
              key={layer.label}
              className={`py-8 ${i < LAYERS.length - 1 ? "border-b border-border" : ""}`}
            >
              <h3 className="text-xl font-semibold text-foreground md:text-2xl">
                {layer.label}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground md:text-base">
                {layer.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Client island: track switcher + curriculum accordion */}
      <CurriculumSection />

      {/* Cost + CTA */}
      <section className="border-t border-border bg-card px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Completely free. No catch.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            No tuition. No equity. No hidden fees. Buffalo Projects is free
            because building shouldn&apos;t cost money — it should cost effort.
            You walk away with a project page — a living record of your
            milestones, your pod, and what you shipped.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-medium text-primary-foreground transition-all hover:bg-primary-hover"
            >
              Start your project page &rarr;
            </Link>
            <Link
              href="/mentor"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground/80"
            >
              Become a mentor
            </Link>
          </div>
        </div>
      </section>

      {/* What happens after */}
      <section className="px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <div className="max-w-2xl">
          <div className="space-y-6">
            <h2 className="font-display text-2xl font-semibold text-foreground">
              What happens after
            </h2>
            <div className="grid gap-6 md:grid-cols-3">
              <div>
                <h3 className="text-sm font-medium text-foreground">
                  Project page
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Your work becomes a living portfolio at
                  buffaloprojects.com/b/you
                </p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-foreground">
                  Opportunities
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Access internships, jobs, and grants matched to your project
                </p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-foreground">
                  Community
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Stay connected with your cohort and the builder network
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
