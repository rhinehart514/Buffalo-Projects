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

const WHAT_YOU_GET = [
  {
    title: "Post opportunities",
    desc: "Jobs, grants, mentorships, events, collaborations — all in one place, visible to active builders.",
  },
  {
    title: "Auto-matched by skill tags",
    desc: "Every opportunity is matched to builders by what they actually build. No keyword spam, no manual filtering.",
  },
  {
    title: "See project pages, not resumes",
    desc: "Builder project pages show shipped work, logged milestones, and verified contributions. Real output, not self-reported bullet points.",
  },
  {
    title: "Your LinkedIn company page linked",
    desc: "Every opportunity carries your org's LinkedIn for credibility. Builders know exactly who's behind it.",
  },
  {
    title: "Private org dashboard",
    desc: "See which builders match your opportunities, track engagement, and manage your postings from one view.",
  },
];

const STEPS = [
  {
    number: "01",
    title: "We create your org",
    desc: "Reach out and we'll set up your organization. Admin access, branding, LinkedIn link — ready in a day.",
  },
  {
    number: "02",
    title: "Your team posts opportunities",
    desc: "Add jobs, grants, events, or mentorships. Tag skills, set deadlines, and publish. Takes two minutes.",
  },
  {
    number: "03",
    title: "Builders find you",
    desc: "Matched builders see your opportunities on their dashboard. You see their project pages — what they shipped, not what they claim.",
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
          Your builders are already here.
          <br />
          <span className="text-muted-foreground">Connect with them.</span>
        </m.h1>
        <m.p
          className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.2}
        >
          Buffalo Projects is a project page platform where work is logged,
          verified, and visible. As an organization, you post opportunities and
          get matched to builders by what they actually ship — not what they put
          on a resume.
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

      {/* What you get */}
      <section className="border-t border-border px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <m.p
          className="mb-10 font-mono text-xs uppercase tracking-[0.3em] text-primary/70"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          custom={0}
        >
          What your organization gets
        </m.p>
        <div className="max-w-2xl space-y-0">
          {WHAT_YOU_GET.map((item, i) => (
            <m.div
              key={item.title}
              className={`py-8 ${i < WHAT_YOU_GET.length - 1 ? "border-b border-border" : ""}`}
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
            Free. By invitation.
          </m.h2>
          <m.p
            className="mt-4 text-base leading-relaxed text-muted-foreground"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.1}
          >
            We&apos;re onboarding organizations individually during early
            access. No cost, no commitment — just real builders matched to your
            opportunities. Reach out and we&apos;ll have you set up in a day.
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
