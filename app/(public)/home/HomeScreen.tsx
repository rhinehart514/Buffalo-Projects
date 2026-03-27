"use client";

import {
  IconBrandGithub,
  IconActivity,
  IconUserCheck,
  IconBriefcase,
  IconArrowRight,
  IconCode,
  IconRocket,
  IconEye,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { type ComponentType, useEffect } from "react";

import { useAuthStore } from "@/stores/authStore";

// ── Animation variants ──────────────────────────────────────────────

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, delay, ease: EASE },
  }),
};

const stagger = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.1, delayChildren: 0.3 },
  },
};

const staggerChild = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

// ── Data ────────────────────────────────────────────────────────────

const STEPS: {
  num: string;
  title: string;
  desc: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ComponentType<any>;
}[] = [
  {
    num: "01",
    title: "Connect GitHub",
    desc: "One click. Your repos, languages, and commit history populate your page automatically.",
    icon: IconBrandGithub,
  },
  {
    num: "02",
    title: "Ship work",
    desc: "Every commit, release, and milestone you log becomes visible proof of what you build.",
    icon: IconActivity,
  },
  {
    num: "03",
    title: "Get recognized",
    desc: "Collect vouches from people who witnessed your work. Get found for what you actually do.",
    icon: IconUserCheck,
  },
];

const FEATURES: {
  title: string;
  desc: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ComponentType<any>;
}[] = [
  {
    title: "Auto-updating project page",
    desc: "Your page at /b/you stays current because it pulls from your real work — not a doc you'll never update.",
    icon: IconCode,
  },
  {
    title: "Work activity timeline",
    desc: "Commits, releases, manual entries — all logged in a timeline that shows consistency, not just claims.",
    icon: IconActivity,
  },
  {
    title: "Vouch system",
    desc: "People who witnessed your work endorse it by name. Not LinkedIn endorsements from strangers.",
    icon: IconUserCheck,
  },
  {
    title: "Opportunity matching",
    desc: "Jobs, grants, mentorships matched to your actual skills. Organizations find you through your work.",
    icon: IconBriefcase,
  },
];

const TRIGGER_MOMENTS = [
  {
    quote: "127 applications. 3 form rejections.",
    label: "Job seekers doing everything right, getting nothing back.",
  },
  {
    quote: "5 years of work trapped behind a corporate firewall.",
    label: "Laid off with nothing portable to show.",
  },
  {
    quote: "Can I even call myself a developer?",
    label: "Self-taught builders who need their work confirmed as real.",
  },
  {
    quote: "My portfolio is 2 years out of date.",
    label: "Makers who build constantly but never update their site.",
  },
];

// ── Component ───────────────────────────────────────────────────────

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
    <div className="bg-background">
      {/* ── Hero ──────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        {/* Subtle gradient accent */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary/[0.03] via-transparent to-transparent" />

        <div className="relative mx-auto max-w-4xl px-6 pt-32 pb-20 md:pt-40 md:pb-28 text-center">
          <m.h1
            className="font-display text-4xl font-bold tracking-[-0.03em] text-foreground md:text-6xl lg:text-7xl leading-[1.1]"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0}
          >
            Buffalo is a
            <br />
            builder culture.
          </m.h1>

          <m.p
            className="mx-auto mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground md:text-xl"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.1}
          >
            Your work is the resume. Everything else is theater.
          </m.p>

          <m.p
            className="mx-auto mt-4 max-w-md text-base leading-relaxed text-muted-foreground/70"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.18}
          >
            Get a project page that builds itself from your actual output.
            Ship work, collect vouches, get found for what you build.
          </m.p>

          <m.div
            className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.26}
          >
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-3.5 text-sm font-medium text-foreground hover:brightness-110 transition-all no-underline"
            >
              Get your project page
              <IconArrowRight size={16} />
            </Link>
            <Link
              href="/b/jacob-rhinehart"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors no-underline"
            >
              <IconEye size={15} />
              See an example
            </Link>
          </m.div>

          <m.p
            className="mt-6 text-xs text-muted-foreground/50"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.34}
          >
            Free forever. Open source. No catch.
          </m.p>
        </div>
      </section>

      {/* ── The Problem ──────────────────────────────────────────── */}
      <section className="border-t border-border/50 bg-card/30">
        <div className="mx-auto max-w-4xl px-6 py-20 md:py-28">
          <m.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center"
          >
            <m.p
              variants={staggerChild}
              className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-4"
            >
              The problem
            </m.p>
            <m.h2
              variants={staggerChild}
              className="font-display text-2xl font-bold tracking-tight text-foreground md:text-4xl"
            >
              Nobody sees what you build.
            </m.h2>
            <m.p
              variants={staggerChild}
              className="mx-auto mt-4 max-w-lg text-base text-muted-foreground leading-relaxed"
            >
              Resumes are fiction. LinkedIn is performance. Portfolios go stale
              in 90 days. GitHub is green squares nobody looks at. You need
              something that stays current because it&apos;s connected to your
              actual work.
            </m.p>
          </m.div>

          <m.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={stagger}
            className="mt-16 grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            {TRIGGER_MOMENTS.map((moment) => (
              <m.div
                key={moment.quote}
                variants={staggerChild}
                className="rounded-xl border border-border/50 bg-background p-6"
              >
                <p className="text-base font-medium text-foreground italic leading-snug">
                  &ldquo;{moment.quote}&rdquo;
                </p>
                <p className="mt-3 text-xs text-muted-foreground">
                  {moment.label}
                </p>
              </m.div>
            ))}
          </m.div>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────── */}
      <section className="border-t border-border/50">
        <div className="mx-auto max-w-4xl px-6 py-20 md:py-28">
          <m.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <m.p
              variants={staggerChild}
              className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-4"
            >
              How it works
            </m.p>
            <m.h2
              variants={staggerChild}
              className="font-display text-2xl font-bold tracking-tight text-foreground md:text-4xl"
            >
              Three steps. Zero maintenance.
            </m.h2>
          </m.div>

          <m.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={stagger}
            className="grid grid-cols-1 gap-6 md:grid-cols-3"
          >
            {STEPS.map((step) => (
              <m.div
                key={step.num}
                variants={staggerChild}
                className="group relative rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/30 hover:bg-primary/[0.02]"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 border border-primary/20">
                    <step.icon
                      size={20}
                      className="text-primary"
                    />
                  </div>
                  <span className="text-xs font-mono text-muted-foreground/50">
                    {step.num}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {step.desc}
                </p>
              </m.div>
            ))}
          </m.div>
        </div>
      </section>

      {/* ── What you get ─────────────────────────────────────────── */}
      <section className="border-t border-border/50 bg-card/30">
        <div className="mx-auto max-w-4xl px-6 py-20 md:py-28">
          <m.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <m.p
              variants={staggerChild}
              className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-4"
            >
              What you get
            </m.p>
            <m.h2
              variants={staggerChild}
              className="font-display text-2xl font-bold tracking-tight text-foreground md:text-4xl"
            >
              A project page that proves it.
            </m.h2>
            <m.p
              variants={staggerChild}
              className="mx-auto mt-4 max-w-md text-base text-muted-foreground"
            >
              Everything auto-updates. Nothing goes stale.
            </m.p>
          </m.div>

          <m.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={stagger}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            {FEATURES.map((feature) => (
              <m.div
                key={feature.title}
                variants={staggerChild}
                className="rounded-xl border border-border/50 bg-background p-6 transition-all hover:border-primary/20"
              >
                <div className="flex items-center gap-3 mb-3">
                  <feature.icon
                    size={18}
                    className="text-primary shrink-0"
                  />
                  <h3 className="text-sm font-semibold text-foreground">
                    {feature.title}
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {feature.desc}
                </p>
              </m.div>
            ))}
          </m.div>

          {/* Example link */}
          <m.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            custom={0}
            className="mt-10 text-center"
          >
            <Link
              href="/b/jacob-rhinehart"
              className="inline-flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 transition-colors no-underline"
            >
              See a live project page
              <IconArrowRight size={14} />
            </Link>
          </m.div>
        </div>
      </section>

      {/* ── Cohort teaser ────────────────────────────────────────── */}
      <section className="border-t border-border/50">
        <div className="mx-auto max-w-4xl px-6 py-20 md:py-28">
          <m.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.04] to-transparent p-8 md:p-12"
          >
            <m.div variants={staggerChild} className="flex items-center gap-2 mb-4">
              <IconRocket size={18} className="text-primary" />
              <span className="text-[10px] font-mono uppercase tracking-widest text-primary">
                For serious builders
              </span>
            </m.div>

            <m.h2
              variants={staggerChild}
              className="font-display text-2xl font-bold tracking-tight text-foreground md:text-3xl"
            >
              Join a cohort. Ship something real.
            </m.h2>

            <m.p
              variants={staggerChild}
              className="mt-4 max-w-lg text-base text-muted-foreground leading-relaxed"
            >
              5 weeks. A pod of builders. Weekly milestones, accountability
              partners, and a demo day at the end. Solo builders get a project
              page. Cohort builders get a career.
            </m.p>

            <m.div
              variants={staggerChild}
              className="mt-6 flex flex-wrap gap-2"
            >
              {["Pod groups", "Weekly sessions", "Mentorship", "Demo day"].map(
                (tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-primary/20 bg-primary/[0.06] px-3 py-1 text-xs text-primary"
                  >
                    {tag}
                  </span>
                ),
              )}
            </m.div>

            <m.div variants={staggerChild} className="mt-8">
              <Link
                href="/program"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all no-underline"
              >
                Learn about the program
                <IconArrowRight size={16} />
              </Link>
            </m.div>
          </m.div>
        </div>
      </section>

      {/* ── Bottom CTA ───────────────────────────────────────────── */}
      <section className="border-t border-border/50">
        <div className="mx-auto max-w-4xl px-6 py-24 md:py-32 text-center">
          <m.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
          >
            <m.h2
              variants={staggerChild}
              className="font-display text-3xl font-bold tracking-tight text-foreground md:text-5xl"
            >
              Join the culture.
              <br />
              Ship the work.
            </m.h2>

            <m.p
              variants={staggerChild}
              className="mx-auto mt-6 max-w-md text-base text-muted-foreground leading-relaxed"
            >
              Your project page is waiting. Connect your work, let it
              speak for itself, and be part of something builders actually need.
            </m.p>

            <m.div
              variants={staggerChild}
              className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
            >
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-3.5 text-sm font-medium text-foreground hover:brightness-110 transition-all no-underline"
              >
                Get your project page
                <IconArrowRight size={16} />
              </Link>
              <Link
                href="/builders"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors no-underline"
              >
                Browse the builder directory &rarr;
              </Link>
            </m.div>

            <m.div
              variants={staggerChild}
              className="mt-8 flex items-center justify-center gap-6 text-xs text-muted-foreground/50"
            >
              <span>Free forever</span>
              <span className="h-3 w-px bg-border" />
              <span>Open source</span>
              <span className="h-3 w-px bg-border" />
              <span>No catch</span>
            </m.div>
          </m.div>
        </div>
      </section>
    </div>
  );
}
