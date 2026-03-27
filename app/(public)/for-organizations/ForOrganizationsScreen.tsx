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

const WAYS_IN = [
  "Post a job or internship",
  "Mentor a builder",
  "Sponsor a cohort event",
  "Offer a grant or resource",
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
          The resume is dead.
          <br />
          <span className="text-muted-foreground">
            The work speaks for itself.
          </span>
        </m.h1>
        <m.p
          className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.2}
        >
          Buffalo Projects is where you find people by what they&apos;ve
          actually built &mdash; not what they claim on a PDF. Live projects,
          real activity, endorsements from people who watched them do&nbsp;it.
        </m.p>
        <m.div
          className="mt-8 flex flex-wrap items-center gap-4"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.3}
        >
          <a
            href="#sign-up"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110 no-underline"
          >
            Get involved &rarr;
          </a>
          <Link
            href="/builders"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground no-underline"
          >
            See the builders &rarr;
          </Link>
        </m.div>
      </section>

      {/* Ways to get involved */}
      <section className="border-t border-border px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <div className="max-w-2xl">
          <m.p
            className="mb-6 font-mono text-xs uppercase tracking-[0.3em] text-primary/70"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0}
          >
            Ways to get involved
          </m.p>
          <div className="space-y-3">
            {WAYS_IN.map((item, i) => (
              <m.p
                key={item}
                className="text-lg text-foreground/80 md:text-xl"
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                custom={0.05 + i * 0.06}
              >
                {item}
              </m.p>
            ))}
          </div>
          <m.p
            className="mt-8 text-sm leading-relaxed text-muted-foreground"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.3}
          >
            Every builder has a project page with live work, real activity, and
            endorsements from people who saw them do it. No resumes. No
            guessing.
          </m.p>
          <m.div
            className="mt-4"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.35}
          >
            <Link
              href="/b/jacob-rhinehart"
              className="text-sm text-primary hover:text-primary/80 transition-colors no-underline"
            >
              See what a builder page looks like &rarr;
            </Link>
          </m.div>
        </div>
      </section>

      {/* Sign up form */}
      <section
        id="sign-up"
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
            Interested? Let us know.
          </m.h2>
          <m.p
            className="mt-4 mb-8 text-base leading-relaxed text-muted-foreground"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.1}
          >
            Tell us who you are and we&apos;ll reach out. No commitment, no
            fees, no catch.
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
