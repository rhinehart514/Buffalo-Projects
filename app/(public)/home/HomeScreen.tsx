"use client";

import { m, useScroll, useTransform } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";

import { useAuthStore } from "@/stores/authStore";

/* ── animation variants ───────────────────────────── */

const ease = [0.16, 1, 0.3, 1] as const;

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (delay: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, delay, ease },
  }),
};

const stagger = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.1 },
  },
};

const staggerChild = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease },
  },
};

/* ── content ──────────────────────────────────────── */

const BROKEN = [
  { label: "Resumes", verdict: "Self-reported fiction" },
  { label: "LinkedIn", verdict: "Endorsements from strangers" },
  { label: "Portfolios", verdict: "Stale in 90 days" },
  { label: "Degrees", verdict: "Measure seat time, not output" },
  { label: "GitHub", verdict: "Green squares nobody looks at" },
  { label: "Certificates", verdict: "Prove you watched videos" },
];

const FEATURES = [
  {
    title: "Live projects",
    desc: "Your deployed work, verified as live — not screenshots.",
  },
  {
    title: "GitHub sync",
    desc: "Commits, repos, and languages pulled automatically.",
  },
  {
    title: "Peer vouches",
    desc: "Endorsements from people who witnessed your work.",
  },
  {
    title: "Always current",
    desc: "Updates as you ship. Never stale.",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Sign up and connect GitHub",
    desc: "One click. Your profile starts building from your repos, languages, and activity.",
  },
  {
    n: "02",
    title: "Your project page builds itself",
    desc: "Milestones, live projects, activity — auto-populated. Not a portfolio you\u2019ll never update.",
  },
  {
    n: "03",
    title: "Get vouched. Get found.",
    desc: "People who witnessed your work endorse it. Organizations find you through what you\u2019ve built.",
  },
];

const AUDIENCES = [
  {
    tag: "I build things",
    title: "Builders",
    desc: "A project page that proves what you\u2019ve shipped. GitHub syncs automatically. Milestones, vouches, and a live preview\u00a0\u2014 all in one place.",
    cta: "Get your project page",
    href: "/signup",
  },
  {
    tag: "I hire or support builders",
    title: "Organizations",
    desc: "Post opportunities. Browse verified profiles with live projects, real activity, and peer endorsements. Proof, not promises.",
    cta: "Learn more",
    href: "/for-organizations",
  },
  {
    tag: "I guide builders",
    title: "Mentors",
    desc: "Guide builders through structured cohorts. Your mentorship shows up on their pages. Build your reputation developing talent.",
    cta: "Become a mentor",
    href: "/mentor",
  },
];

/* ── scroll-triggered section ─────────────────────── */

function ScrollSection({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <m.section
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-80px" }}
      variants={{
        hidden: { opacity: 0, y: 32 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.7, ease },
        },
      }}
    >
      {children}
    </m.section>
  );
}

/* ── page ─────────────────────────────────────────── */

export function HomeScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const isAuthenticated = !authLoading && !!user;
  const heroRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 80]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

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
      {/* ═══ HERO ═══ */}
      <div
        ref={heroRef}
        className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden px-6"
      >
        {/* Subtle radial glow */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-[600px] w-[600px] rounded-full bg-primary/[0.04] blur-[120px]" />
        </div>

        <m.div
          className="relative w-full max-w-3xl text-center"
          style={{ y: heroY, opacity: heroOpacity }}
        >
          <m.p
            className="mb-6 text-xs font-mono uppercase tracking-[0.2em] text-primary"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0}
          >
            Recognition infrastructure for builders
          </m.p>

          <m.h1
            className="font-display text-4xl font-semibold tracking-[-0.04em] text-foreground md:text-6xl lg:text-7xl"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.1}
          >
            Your work is the resume.
          </m.h1>

          <m.p
            className="mt-3 font-display text-2xl font-medium tracking-[-0.02em] text-muted-foreground md:text-3xl lg:text-4xl"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.22}
          >
            Everything else is theater.
          </m.p>

          <m.p
            className="mx-auto mt-8 max-w-lg text-base leading-relaxed text-muted-foreground md:text-lg"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.36}
          >
            A project page that builds itself from your actual output. Verified
            by people who witnessed it.
          </m.p>

          <m.div
            className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.5}
          >
            <Link
              href="/signup"
              className="inline-flex items-center rounded-full bg-primary px-8 py-3 text-sm font-medium text-foreground no-underline transition-all hover:brightness-110"
            >
              Get your project page
            </Link>
            <Link
              href="/b/jacob-rhinehart"
              className="text-sm text-muted-foreground no-underline transition-colors hover:text-foreground"
            >
              See an example &rarr;
            </Link>
          </m.div>
        </m.div>

        {/* Scroll hint */}
        <m.div
          className="absolute bottom-8 left-1/2 -translate-x-1/2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2, duration: 0.8 }}
        >
          <div className="flex h-8 w-5 items-start justify-center rounded-full border-2 border-muted-foreground/20 p-1">
            <m.div
              className="h-1.5 w-1 rounded-full bg-muted-foreground/40"
              animate={{ y: [0, 8, 0] }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
          </div>
        </m.div>
      </div>

      {/* ═══ THE PROBLEM ═══ */}
      <ScrollSection className="px-6 py-24 md:py-32">
        <div className="mx-auto max-w-2xl">
          <p className="mb-4 text-xs font-mono uppercase tracking-[0.2em] text-primary/70">
            The problem
          </p>
          <h2 className="text-2xl font-semibold tracking-[-0.03em] text-foreground md:text-4xl">
            You already know the system is broken.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            Every way builders prove their work today is self-reported, stale,
            or meaningless.
          </p>

          <m.div
            className="mt-12 divide-y divide-border/50"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-40px" }}
            variants={stagger}
          >
            {BROKEN.map((row) => (
              <m.div
                key={row.label}
                className="flex items-baseline justify-between gap-4 py-4"
                variants={staggerChild}
              >
                <span className="text-base font-medium text-foreground/50 line-through decoration-foreground/15">
                  {row.label}
                </span>
                <span className="text-right text-sm text-muted-foreground">
                  {row.verdict}
                </span>
              </m.div>
            ))}
          </m.div>
        </div>
      </ScrollSection>

      {/* ═══ THE PRODUCT ═══ */}
      <ScrollSection className="px-6 py-24 md:py-32">
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-4 text-xs font-mono uppercase tracking-[0.2em] text-primary/70">
            The replacement
          </p>
          <h2 className="text-2xl font-semibold tracking-[-0.03em] text-foreground md:text-4xl">
            A page that proves what you&apos;ve built.
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-muted-foreground">
            Your project page at{" "}
            <span className="text-foreground/70">
              buffaloprojects.com/b/you
            </span>{" "}
            updates itself from your GitHub. Milestones, activity, and
            endorsements&nbsp;&mdash; all automatic.
          </p>
        </div>

        <m.div
          className="mx-auto mt-16 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-40px" }}
          variants={stagger}
        >
          {FEATURES.map((f) => (
            <m.div
              key={f.title}
              className="rounded-xl border border-border bg-card p-6 text-left"
              variants={staggerChild}
            >
              <p className="text-sm font-semibold text-foreground">{f.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {f.desc}
              </p>
            </m.div>
          ))}
        </m.div>
      </ScrollSection>

      {/* ═══ HOW IT WORKS ═══ */}
      <ScrollSection className="px-6 py-24 md:py-32">
        <div className="mx-auto max-w-2xl">
          <p className="mb-4 text-xs font-mono uppercase tracking-[0.2em] text-primary/70">
            How it works
          </p>
          <h2 className="text-2xl font-semibold tracking-[-0.03em] text-foreground md:text-4xl">
            Three steps. No&nbsp;catch.
          </h2>

          <m.div
            className="mt-12 space-y-10"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-40px" }}
            variants={stagger}
          >
            {STEPS.map((s) => (
              <m.div key={s.n} className="flex gap-6" variants={staggerChild}>
                <span className="shrink-0 select-none font-display text-3xl font-bold text-primary/20">
                  {s.n}
                </span>
                <div>
                  <p className="text-base font-semibold text-foreground">
                    {s.title}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {s.desc}
                  </p>
                </div>
              </m.div>
            ))}
          </m.div>
        </div>
      </ScrollSection>

      {/* ═══ WHO IT'S FOR ═══ */}
      <ScrollSection className="px-6 py-24 md:py-32">
        <div className="mx-auto max-w-4xl">
          <div className="mb-12 text-center">
            <p className="mb-4 text-xs font-mono uppercase tracking-[0.2em] text-primary/70">
              Who it&apos;s for
            </p>
            <h2 className="text-2xl font-semibold tracking-[-0.03em] text-foreground md:text-4xl">
              Builders, organizations, and mentors.
            </h2>
          </div>

          <m.div
            className="grid grid-cols-1 gap-4 md:grid-cols-3"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-40px" }}
            variants={stagger}
          >
            {AUDIENCES.map((a) => (
              <m.div key={a.title} variants={staggerChild}>
                <Link
                  href={a.href}
                  className="group flex h-full flex-col rounded-xl border border-border bg-card p-6 no-underline transition-all hover:border-primary/40"
                >
                  <p className="mb-3 text-[10px] font-mono uppercase tracking-[0.15em] text-primary/60">
                    {a.tag}
                  </p>
                  <p className="text-lg font-semibold text-foreground">
                    {a.title}
                  </p>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {a.desc}
                  </p>
                  <p className="mt-4 text-sm font-medium text-primary transition-transform group-hover:translate-x-1">
                    {a.cta} &rarr;
                  </p>
                </Link>
              </m.div>
            ))}
          </m.div>
        </div>
      </ScrollSection>

      {/* ═══ COMMUNITY ═══ */}
      <ScrollSection className="px-6 py-24 text-center md:py-32">
        <div className="mx-auto max-w-2xl">
          <p className="mb-4 text-xs font-mono uppercase tracking-[0.2em] text-primary/70">
            Community
          </p>
          <h2 className="text-2xl font-semibold tracking-[-0.03em] text-foreground md:text-4xl">
            See who&apos;s building.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            Browse project pages from builders shipping real work. Every page is
            live, verified, and always current.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/builders"
              className="inline-flex items-center rounded-full border border-border bg-card px-6 py-2.5 text-sm font-medium text-foreground no-underline transition-all hover:border-primary/40"
            >
              Browse builders
            </Link>
            <Link
              href="/opportunities"
              className="text-sm text-muted-foreground no-underline transition-colors hover:text-foreground"
            >
              View opportunities &rarr;
            </Link>
          </div>
        </div>
      </ScrollSection>

      {/* ═══ FINAL CTA ═══ */}
      <section className="px-6 py-24 text-center md:py-32">
        <m.div
          className="mx-auto max-w-2xl"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={{
            hidden: { opacity: 0, y: 24 },
            visible: {
              opacity: 1,
              y: 0,
              transition: { duration: 0.7, ease },
            },
          }}
        >
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-foreground md:text-5xl">
            Your work is the resume.
          </h2>
          <p className="mt-4 text-base text-muted-foreground">
            Free. Open source. No catch.
          </p>
          <div className="mt-8">
            <Link
              href="/signup"
              className="inline-flex items-center rounded-full bg-primary px-8 py-3 text-sm font-medium text-foreground no-underline transition-all hover:brightness-110"
            >
              Get your project page
            </Link>
          </div>
        </m.div>
      </section>

      {/* ═══ FOOTER ═══ */}
      <footer className="border-t border-border/50 px-6 py-12">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 sm:flex-row sm:justify-between">
          <p className="text-xs text-muted-foreground/50">Buffalo Projects</p>
          <nav className="flex gap-6" aria-label="Footer">
            <Link
              href="/builders"
              className="text-xs text-muted-foreground/50 no-underline transition-colors hover:text-foreground"
            >
              Builders
            </Link>
            <Link
              href="/opportunities"
              className="text-xs text-muted-foreground/50 no-underline transition-colors hover:text-foreground"
            >
              Opportunities
            </Link>
            <Link
              href="/for-organizations"
              className="text-xs text-muted-foreground/50 no-underline transition-colors hover:text-foreground"
            >
              Organizations
            </Link>
            <Link
              href="/mentor"
              className="text-xs text-muted-foreground/50 no-underline transition-colors hover:text-foreground"
            >
              Mentors
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
