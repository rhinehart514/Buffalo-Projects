"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { useEffect } from "react";

import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { useAuthStore } from "@/stores/authStore";

const EASE: [number, number, number, number] = [0.25, 0.1, 0.25, 1];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay, ease: EASE },
  }),
};

const ORG_CARDS = [
  {
    title: "Post opportunities",
    desc: "Jobs, grants, mentorships, partnerships, accelerator spots, event sponsorships. Auto-matched to builders by skills and activity.",
  },
  {
    title: "Browse verified work",
    desc: "Every builder has a project page with live projects, GitHub activity, milestones, and peer endorsements. See what they built, not what they claim.",
  },
  {
    title: "Join the ecosystem",
    desc: "Sponsor cohort events, mentor builders, partner on projects. You decide the commitment level.",
  },
];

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
    <div className="min-h-[100dvh] bg-background">
      {/* Hero */}
      <div className="flex min-h-[100dvh] items-center justify-center px-6">
        <div className="w-full max-w-xl space-y-8 text-center">
          <m.h1
            className="font-display text-4xl font-semibold tracking-[-0.04em] text-foreground md:text-5xl lg:text-6xl"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0}
          >
            You built something.
            <br />
            <span className="text-muted-foreground">Nobody saw it.</span>
          </m.h1>

          <m.p
            className="mx-auto max-w-md text-base text-foreground-secondary md:text-lg"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.15}
          >
            A project page that builds itself as you work. Launching soon.
          </m.p>

          <m.div
            className="flex flex-col items-center gap-4"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.3}
          >
            <Link
              href="/b/jacob-rhinehart"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all no-underline"
            >
              See what it looks like &rarr;
            </Link>

            <div className="w-full max-w-xs">
              <LinkedInButton label="Sign up for early access" />
            </div>

            <Link
              href="/signup"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground no-underline"
            >
              Or sign up with email &rarr;
            </Link>
          </m.div>

          <m.p
            className="text-xs text-muted-foreground/60"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.45}
          >
            Looking to connect with builders?{" "}
            <Link
              href="/for-organizations"
              className="text-muted-foreground/60 hover:text-foreground transition-colors underline underline-offset-2 no-underline"
            >
              Organizations start here &rarr;
            </Link>
          </m.p>
        </div>
      </div>

      {/* How it works */}
      <section
        id="how-it-works"
        className="scroll-mt-20 border-t border-border px-6 py-20 md:px-12 md:py-28 lg:px-20"
      >
        <div className="mx-auto max-w-3xl">
          <m.p
            className="mb-4 font-mono text-xs uppercase tracking-[0.3em] text-primary/70"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0}
          >
            How it works
          </m.p>
          <m.h2
            className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.1}
          >
            A project page that builds itself.
          </m.h2>
          <m.p
            className="mt-4 text-base text-muted-foreground md:text-lg"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.2}
          >
            Log what you ship each week. Your project page updates automatically
            — projects, milestones, metrics, all in one link.
          </m.p>

          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Log your work",
                desc: "Ship something? Write what you built, what you learned, and what\u2019s next. Takes 2 minutes.",
              },
              {
                step: "02",
                title: "Your page builds itself",
                desc: "Projects, milestones, metrics, and vouches — organized into one project page automatically.",
              },
              {
                step: "03",
                title: "Send it instead of a resume",
                desc: "One link replaces your resume, portfolio, and cover letter. Evaluators see verified work, not bullet points.",
              },
            ].map((item, i) => (
              <m.div
                key={item.step}
                className="rounded-xl border border-border bg-card p-6 space-y-3"
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                custom={0.25 + i * 0.1}
              >
                <p className="font-mono text-xs text-primary/50">{item.step}</p>
                <h3 className="text-lg font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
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
            custom={0.55}
          >
            <Link
              href="/b/jacob-rhinehart"
              className="text-sm text-primary hover:text-primary/80 transition-colors no-underline"
            >
              See a real project page &rarr;
            </Link>
          </m.div>
        </div>
      </section>

      {/* For organizations */}
      <section className="border-t border-border px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <div className="mx-auto max-w-3xl">
          <m.p
            className="mb-4 font-mono text-xs uppercase tracking-[0.3em] text-primary/70"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0}
          >
            For organizations
          </m.p>
          <m.h2
            className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.1}
          >
            Connect with builders who actually ship.
            <br />
            <span className="text-muted-foreground">
              Not resumes. Real work.
            </span>
          </m.h2>
          <m.p
            className="mt-4 text-base text-muted-foreground md:text-lg"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.2}
          >
            Post opportunities, browse verified builder profiles, and connect
            with a community of people who build things. Jobs, grants,
            mentorships, partnerships, events — all matched to builders by what
            they actually ship.
          </m.p>

          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
            {ORG_CARDS.map((card, i) => (
              <m.div
                key={card.title}
                className="rounded-xl border border-border bg-card p-6 space-y-3"
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                custom={0.25 + i * 0.1}
              >
                <h3 className="text-lg font-semibold text-foreground">
                  {card.title}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {card.desc}
                </p>
              </m.div>
            ))}
          </div>

          <m.div
            className="mt-8 flex flex-wrap items-center gap-6"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.55}
          >
            <Link
              href="/for-organizations"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all no-underline"
            >
              Learn how it works &rarr;
            </Link>
            <Link
              href="/b/jacob-rhinehart"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors no-underline"
            >
              See a builder project page &rarr;
            </Link>
          </m.div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="border-t border-border bg-card px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <div className="mx-auto max-w-3xl text-center">
          <m.h2
            className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0}
          >
            Free. Open. No catch.
          </m.h2>
          <m.p
            className="mx-auto mt-4 max-w-md text-base text-muted-foreground md:text-lg"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.1}
          >
            No platform fee. No paywall. Your work is the resume.
          </m.p>
          <m.div
            className="mt-8 flex flex-col items-center gap-4"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.2}
          >
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all no-underline"
            >
              Get your project page &rarr;
            </Link>
            <Link
              href="/for-organizations"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors no-underline"
            >
              I represent an organization &rarr;
            </Link>
          </m.div>
        </div>
      </section>
    </div>
  );
}
