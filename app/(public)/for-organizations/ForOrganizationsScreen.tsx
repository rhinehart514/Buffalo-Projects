"use client";

import { m } from "framer-motion";
import Link from "next/link";

import { OrgRequestForm } from "./OrgRequestForm";

const EASE: [number, number, number, number] = [0.25, 0.1, 0.25, 1];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay, ease: EASE },
  }),
};

const WHAT_YOU_CAN_DO = [
  {
    title: "Post opportunities",
    desc: "Jobs, grants, internships, mentorships, partnerships, accelerator spots, event sponsorships. Tagged and auto-matched to builders by skills and activity.",
  },
  {
    title: "Browse verified builder profiles",
    desc: "Live projects, GitHub commits, weekly milestones, peer endorsements. See what they built, not what they claim.",
  },
  {
    title: "Sponsor cohort events",
    desc: "5-week builder cohorts with demo days, mentor sessions, and workshops. Put your name in front of the people who build things.",
  },
  {
    title: "Partner on projects",
    desc: "Post a project brief and connect with matched builders. You define the scope, they do the work.",
  },
];

const WHAT_A_PAGE_SHOWS = [
  {
    title: "Live projects, not screenshots",
    desc: "Deployed projects, embedded and running. Click through them yourself — no demo needed.",
  },
  {
    title: "Verified activity, not claims",
    desc: "GitHub commits, deployment history, and weekly milestones — timestamped and real. See if they shipped last week or last year.",
  },
  {
    title: "Peer endorsements, not self-assessments",
    desc: "Named individuals who witnessed the work vouch for specific contributions. Real statements from real people.",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Browse or post",
    desc: "Search the builder directory, or post an opportunity and let matched builders come to you.",
  },
  {
    number: "02",
    title: "See verified work",
    desc: "Every builder has a project page with live projects, activity, milestones, and endorsements — all on one link.",
  },
  {
    number: "03",
    title: "Connect directly",
    desc: "Reach out through linked profiles, or let builders apply to your posted opportunities.",
  },
];

export function ForOrganizationsScreen() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20">
      {/* Hero */}
      <section className="px-6 pb-16 pt-32 md:px-12 lg:px-20">
        <m.p
          className="mb-4 font-mono text-xs uppercase tracking-[0.3em] text-primary/70"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0}
        >
          For organizations
        </m.p>
        <m.h1
          className="max-w-3xl font-display text-4xl font-bold leading-tight tracking-tight md:text-6xl"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.1}
        >
          The builders are here.
          <br />
          <span className="text-muted-foreground">
            Bring the opportunities.
          </span>
        </m.h1>
        <m.p
          className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.2}
        >
          Buffalo is where builders prove what they can do. Organizations post
          opportunities, browse real work, and connect with people who actually
          ship. Jobs, grants, mentorships, partnerships, events — all in one
          place.
        </m.p>
        <m.div
          className="mt-8 flex flex-wrap items-center gap-4"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.3}
        >
          <a
            href="#partner-form"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110 no-underline"
          >
            Get started &rarr;
          </a>
          <Link
            href="/b/jacob-rhinehart"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground no-underline"
          >
            See a builder project page &rarr;
          </Link>
        </m.div>
      </section>

      {/* What you can do */}
      <section className="border-t border-border px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <m.p
          className="mb-10 font-mono text-xs uppercase tracking-[0.3em] text-primary/70"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          custom={0}
        >
          What you can do
        </m.p>
        <div className="max-w-2xl space-y-0">
          {WHAT_YOU_CAN_DO.map((item, i) => (
            <m.div
              key={item.title}
              className={`py-8 ${i < WHAT_YOU_CAN_DO.length - 1 ? "border-b border-border" : ""}`}
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={0.05 + i * 0.08}
            >
              <h3 className="text-xl font-semibold text-foreground md:text-2xl">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground md:text-base">
                {item.desc}
              </p>
            </m.div>
          ))}
        </div>
      </section>

      {/* What a project page shows you */}
      <section className="border-t border-border px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <m.p
          className="mb-10 font-mono text-xs uppercase tracking-[0.3em] text-primary/70"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          custom={0}
        >
          What a project page shows you
        </m.p>
        <div className="max-w-2xl space-y-0">
          {WHAT_A_PAGE_SHOWS.map((item, i) => (
            <m.div
              key={item.title}
              className={`py-8 ${i < WHAT_A_PAGE_SHOWS.length - 1 ? "border-b border-border" : ""}`}
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={0.05 + i * 0.08}
            >
              <h3 className="text-xl font-semibold text-foreground md:text-2xl">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground md:text-base">
                {item.desc}
              </p>
            </m.div>
          ))}
        </div>
        <m.div
          className="mt-8"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          custom={0.3}
        >
          <Link
            href="/b/jacob-rhinehart"
            className="text-sm text-primary hover:text-primary/80 transition-colors no-underline"
          >
            See a real project page &rarr;
          </Link>
        </m.div>
      </section>

      {/* How it works */}
      <section className="border-t border-border px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <m.p
          className="mb-10 font-mono text-xs uppercase tracking-[0.3em] text-primary/70"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          custom={0}
        >
          How it works
        </m.p>
        <div className="max-w-2xl space-y-0">
          {STEPS.map((step, i) => (
            <m.div
              key={step.number}
              className={`py-8 ${i < STEPS.length - 1 ? "border-b border-border" : ""}`}
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={0.05 + i * 0.1}
            >
              <p className="mb-2 font-mono text-xs text-primary/50">
                {step.number}
              </p>
              <h3 className="text-xl font-semibold text-foreground md:text-2xl">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground md:text-base">
                {step.desc}
              </p>
            </m.div>
          ))}
        </div>
      </section>

      {/* Partner form */}
      <section
        id="partner-form"
        className="scroll-mt-20 border-t border-border bg-card px-6 py-20 md:px-12 md:py-28 lg:px-20"
      >
        <div className="max-w-2xl">
          <m.h2
            className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0}
          >
            Free. No catch.
          </m.h2>
          <m.p
            className="mt-4 mb-8 text-base leading-relaxed text-muted-foreground"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.1}
          >
            No platform fee, no middleman, no paywall. Tell us about your
            organization and we&apos;ll set you up with a dashboard, auto-matched
            builders, and the ability to post opportunities.
          </m.p>
          <OrgRequestForm />
          <m.div
            className="mt-8"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.3}
          >
            <Link
              href="/"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground/80 no-underline"
            >
              Back to home
            </Link>
          </m.div>
        </div>
      </section>
    </div>
  );
}
