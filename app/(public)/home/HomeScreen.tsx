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

  const INVOLVEMENT_PATHS = [
    {
      title: "Post opportunities",
      desc: "Organizations post jobs, grants, mentorships, and events — auto-matched to builders by what they actually ship.",
      cta: "Post an opportunity",
      href: "/opportunities",
    },
    {
      title: "Back a builder",
      desc: "Vouch for someone whose work you've witnessed. Your name on their project page carries weight.",
      cta: "Browse builders",
      href: "/builders",
    },
    {
      title: "Get involved",
      desc: "Lead a session, give feedback, or make intros. You decide the commitment level.",
      cta: "Sign up",
      href: "/mentor",
    },
  ];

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

      {/* Support builders */}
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
            Support builders
          </m.p>
          <m.h2
            className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.1}
          >
            Know someone building?
            <br />
            <span className="text-muted-foreground">Make sure it counts.</span>
          </m.h2>

          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
            {INVOLVEMENT_PATHS.map((path, i) => (
              <m.div
                key={path.title}
                className="rounded-xl border border-border bg-card p-6 space-y-3"
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                custom={0.15 + i * 0.1}
              >
                <h3 className="text-lg font-semibold text-foreground">
                  {path.title}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {path.desc}
                </p>
                <Link
                  href={path.href}
                  className="inline-block text-sm text-primary hover:text-primary/80 transition-colors no-underline"
                >
                  {path.cta} &rarr;
                </Link>
              </m.div>
            ))}
          </div>

          <m.p
            className="mt-8 text-sm text-muted-foreground"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            custom={0.5}
          >
            Organizations can also see verified project pages instead of resumes
            — no cost, no middleman.{" "}
            <Link
              href="/for-organizations"
              className="text-primary hover:text-primary/80 transition-colors no-underline"
            >
              Learn more
            </Link>
          </m.p>
        </div>
      </section>
    </div>
  );
}
