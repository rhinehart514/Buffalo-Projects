"use client";

import { m } from "framer-motion";
import Link from "next/link";

const EASE: [number, number, number, number] = [0.25, 0.1, 0.25, 1];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay, ease: EASE },
  }),
};

const WHAT_YOU_SEE = [
  {
    title: "Live projects, not screenshots",
    desc: "A builder\u2019s deployed project, embedded and running. Click through it yourself \u2014 no demo needed.",
  },
  {
    title: "Verified activity, not claims",
    desc: "GitHub commits, deployment history, and weekly milestones \u2014 timestamped and real. See if they shipped last week or last year.",
  },
  {
    title: "Peer endorsements, not self-assessments",
    desc: "Named individuals who witnessed the work vouch for specific contributions. Not \u2018endorsed for JavaScript\u2019 \u2014 real statements from real people.",
  },
  {
    title: "Skills from code, not keywords",
    desc: "Languages and frameworks auto-detected from actual repositories. No keyword stuffing. No \u2018proficient in Microsoft Office.\u2019",
  },
  {
    title: "The full journey, not a highlight reel",
    desc: "Week-by-week story of what they built, what they learned, and what broke. You see the thinking, not just the result.",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Browse or receive a link",
    desc: "Builders send their Buffalo URL instead of a resume. Or search the builder directory yourself.",
  },
  {
    number: "02",
    title: "See everything, verified",
    desc: "Live project, GitHub activity, milestones, vouches, metrics \u2014 all on one page. No scheduling a technical screen to figure out if they can actually build.",
  },
  {
    number: "03",
    title: "Reach out directly",
    desc: "Found someone? Contact them through their linked profiles, or post an opportunity and let matched builders come to you.",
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
          Stop reading resumes.
          <br />
          <span className="text-muted-foreground">
            See what people actually built.
          </span>
        </m.h1>
        <m.p
          className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.2}
        >
          Buffalo project pages replace self-reported bullet points with
          verified work &mdash; live projects, timestamped milestones, GitHub
          commits, and peer endorsements. One link tells you more than a stack
          of resumes.
        </m.p>
        <m.div
          className="mt-8"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.3}
        >
          <a
            href="mailto:laney@buffaloprojects.com"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110 no-underline"
          >
            Get started &rarr;
          </a>
        </m.div>
      </section>

      {/* What you see */}
      <section className="border-t border-border px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <m.p
          className="mb-10 font-mono text-xs uppercase tracking-[0.3em] text-primary/70"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          custom={0}
        >
          What you see
        </m.p>
        <div className="max-w-2xl space-y-0">
          {WHAT_YOU_SEE.map((item, i) => (
            <m.div
              key={item.title}
              className={`py-8 ${i < WHAT_YOU_SEE.length - 1 ? "border-b border-border" : ""}`}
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

      {/* CTA */}
      <section className="border-t border-border bg-card px-6 py-20 md:px-12 md:py-28 lg:px-20">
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
            className="mt-4 text-base leading-relaxed text-muted-foreground"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.1}
          >
            No platform fee, no middleman, no paywall. We&apos;re onboarding
            organizations individually during early access. Reach out and see
            your first project pages in a day.
          </m.p>
          <m.div
            className="mt-8 flex flex-wrap items-center gap-4"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.2}
          >
            <a
              href="mailto:laney@buffaloprojects.com"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110 no-underline"
            >
              Get started &rarr;
            </a>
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
