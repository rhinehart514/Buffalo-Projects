"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";

/* ── Date-aware timeline ── */
function getTimeline() {
  const now = new Date();
  const infoSessionOver = now > new Date("2026-03-13T23:59:59-05:00");
  const appsClose = now > new Date("2026-03-14T23:59:59-05:00");
  const kickoffPassed = now > new Date("2026-03-22T23:59:59-05:00");

  const items: {
    date: string;
    label: string;
    highlight: boolean;
    href: string | null;
    past?: boolean;
  }[] = [];

  if (!appsClose) {
    items.push({
      date: "Now",
      label: "Sign-ups open",
      highlight: false,
      href: "/apply",
    });
  }

  items.push({
    date: "Mar 13",
    label: infoSessionOver ? "Info session done" : "Info Session",
    highlight: !infoSessionOver,
    href: infoSessionOver ? null : "/info-session",
    past: infoSessionOver,
  });

  items.push({
    date: "Mar 14",
    label: appsClose ? "Sign-ups closed" : "Sign-ups close",
    highlight: !appsClose,
    href: appsClose ? null : "/apply",
    past: appsClose,
  });

  items.push({
    date: "Mar 22",
    label: "Kickoff",
    highlight: !kickoffPassed,
    href: "/curriculum",
    past: kickoffPassed,
  });

  const demoDayPassed = now > new Date("2026-04-26T23:59:59-05:00");
  items.push({
    date: "Apr 26",
    label: demoDayPassed ? "Demo Day complete" : "Demo Day",
    highlight: !demoDayPassed,
    href: null,
    past: demoDayPassed,
  });

  return items;
}

const timeline = getTimeline();

const layers = [
  {
    num: "01",
    title: "Weekly Sessions",
    desc: "Once a week, the whole cohort meets. You share what you shipped, what broke, what you learned.",
    link: { label: "Curriculum", href: "/curriculum" },
  },
  {
    num: "02",
    title: "Daily Office Hours",
    desc: "Show up when you're stuck. Ask anything.",
    link: { label: "Join", href: "/apply" },
  },
  {
    num: "03",
    title: "Mentor Days",
    desc: "Opt-in sessions on niche topics. Practical feedback from people who've done it.",
    link: { label: "Curriculum", href: "/curriculum" },
  },
];

const APPS_CLOSED = new Date() > new Date("2026-03-14T23:59:59-05:00");

/* ── 5-week journey helper ── */
function getWeekProgress() {
  const kickoff = new Date("2026-03-22");
  const now = new Date();
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  const weekLabels = ["Idea", "Validate", "Build", "Refine", "Demo Day"];
  return weekLabels.map((label, i) => {
    const weekStart = new Date(kickoff.getTime() + i * msPerWeek);
    const weekEnd = new Date(weekStart.getTime() + msPerWeek);
    const isPast = now >= weekEnd;
    const isCurrent = now >= weekStart && now < weekEnd;
    return { label, isPast, isCurrent, weekNum: i + 1 };
  });
}

/* ── Accent color tokens ── */
const accent = {
  text: "text-blue-400",
  textHover: "text-blue-300",
  textMuted: "text-blue-400/70",
  bg: "bg-blue-500",
  bgHover: "bg-blue-400",
  bgSubtle: "bg-blue-500/10",
  border: "border-blue-500/30",
  selection: "selection:bg-blue-400/20",
  mono: "text-blue-400/80",
};

function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setTimeout(() => setAnimated(true), delay);
          observer.unobserve(el);
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [delay]);

  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out ${
        animated ? "opacity-100 translate-y-0" : "opacity-90 translate-y-1"
      } ${className}`}
    >
      {children}
    </div>
  );
}

function WeekJourney() {
  const weeks = getWeekProgress();
  return (
    <div className="mb-12 md:mb-16">
      <div className="flex items-center gap-0 max-w-xl mx-auto">
        {weeks.map((w, i) => (
          <div key={w.weekNum} className="flex items-center flex-1 last:flex-none">
            {/* Circle */}
            <div className="flex flex-col items-center gap-2">
              <div
                className={`w-5 h-5 md:w-6 md:h-6 rounded-full border-2 transition-colors shrink-0 ${
                  w.isPast
                    ? "bg-blue-500 border-blue-500"
                    : w.isCurrent
                      ? "bg-blue-500/40 border-blue-400 shadow-[0_0_8px_rgba(59,130,246,0.5)]"
                      : "bg-transparent border-white/20"
                }`}
              />
              <span
                className={`text-[10px] md:text-xs font-mono whitespace-nowrap ${
                  w.isPast || w.isCurrent ? "text-blue-400" : "text-white/30"
                }`}
              >
                {w.label}
              </span>
            </div>
            {/* Connecting line */}
            {i < weeks.length - 1 && (
              <div
                className={`flex-1 h-0.5 mx-1 ${
                  w.isPast ? "bg-blue-500/60" : "bg-white/[0.08]"
                }`}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function HomeScreen() {
  const [hoveredTrack, setHoveredTrack] = useState<string | null>(null);

  return (
    <div
      className={`bg-[#09090b] text-white ${accent.selection} overflow-x-hidden`}
    >
      {/* ═══ HERO ═══ */}
      <section className="relative min-h-[100svh] flex flex-col justify-center pt-24 md:pt-28 pb-10 md:pb-16">
        <div className="px-6 md:px-12 lg:px-20">
          <Reveal>
            <p
              className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-4`}
            >
              Spring 2026 · Cohort 1 · Buffalo, NY
            </p>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="text-[clamp(3.5rem,12vw,9rem)] font-bold leading-[0.85] tracking-tighter max-w-5xl">
              <span className="text-white">Buffalo</span>
              <br />
              <span className="relative">
                <span
                  className="absolute inset-0 -inset-x-8 -inset-y-4 rounded-full opacity-30 blur-3xl pointer-events-none"
                  style={{
                    background:
                      "radial-gradient(ellipse at center, rgba(59,130,246,0.35) 0%, transparent 70%)",
                  }}
                />
                <span className={`relative ${accent.text}`}>Projects</span>
              </span>
            </h1>
          </Reveal>
          <div className="mt-8 md:mt-10 flex flex-col md:flex-row md:items-end md:justify-between gap-6 max-w-6xl">
            <Reveal delay={160}>
              <p className="text-base md:text-lg text-white/65 max-w-md leading-relaxed">
                A free 5-week accelerator. Pick a project, ship it with a cohort
                behind you, and present what you built at Demo Day.
              </p>
              <p className="mt-3 text-sm text-white/50">
                For founders, operators, and anyone building something real.
              </p>
            </Reveal>
            <Reveal delay={240}>
              <div className="flex flex-wrap items-center gap-4 shrink-0">
                <Link
                  href={APPS_CLOSED ? "/curriculum" : "/apply"}
                  className={`group flex items-center gap-2 text-sm font-medium text-white ${accent.bg} px-6 py-3 rounded-full hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] transition-all`}
                >
                  {APPS_CLOSED ? "Curriculum" : "Join"}
                  <span className="inline-block transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </Link>
                {!APPS_CLOSED && (
                  <Link
                    href="/curriculum"
                    className="text-sm text-white/50 hover:text-white/80 transition-colors"
                  >
                    Curriculum
                  </Link>
                )}
                <Link
                  href="/signin"
                  className="text-sm text-white/50 hover:text-white/65 transition-colors"
                >
                  Sign in
                </Link>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══ PHILOSOPHY — Offset right ═══ */}
      <section className="py-16 md:py-24 border-t border-white/[0.06] bg-white/[0.01]">
        <div className="px-6 md:px-12 lg:px-20">
          <div className="md:ml-[15%] lg:ml-[25%] max-w-2xl">
            <Reveal>
              <h2 className="text-3xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05] text-white">
                Started by builders.
                <br />
                Run by builders.
              </h2>
            </Reveal>
            <Reveal delay={100}>
              <p className="mt-6 text-base md:text-lg leading-relaxed text-white/65">
                We started meeting weekly because building alone is slow and
                quitting is easy. The structure worked — deadlines, pods,
                accountability. So we opened it up. Five weeks, a cohort of
                people shipping alongside you, and Demo Day at the end.
              </p>
            </Reveal>
            <Reveal delay={180}>
              <p className="mt-4 text-base md:text-lg text-white/65 font-medium">
                You bring the project. The cohort brings the momentum.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══ HOW IT WORKS — Two-column sticky ═══ */}
      <section
        id="how-it-works"
        className="scroll-mt-16 border-t border-white/[0.06]"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <div className="md:grid md:grid-cols-12">
          {/* Left sticky */}
          <div className="md:col-span-4 lg:col-span-3 px-6 md:px-12 py-12 md:py-20">
            <div className="md:sticky md:top-24">
              <Reveal>
                <p
                  className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted}`}
                >
                  How it works
                </p>
              </Reveal>
              <Reveal delay={80}>
                <p className="mt-3 text-sm text-white/50 max-w-xs leading-relaxed">
                  Weekly sessions. Daily office hours. Mentors when you need
                  them.
                </p>
              </Reveal>
            </div>
          </div>

          {/* Right — stacked items */}
          <div className="md:col-span-8 lg:col-span-9 border-l border-white/[0.06] px-6 md:px-12 lg:px-16 py-12 md:py-20">
            {layers.map((card, i) => (
              <Reveal key={card.num} delay={i * 80}>
                <div
                  className={`group py-8 md:py-12 ${
                    i < layers.length - 1 ? "border-b border-white/[0.06]" : ""
                  }`}
                >
                  <div className="flex items-baseline gap-5 md:gap-8">
                    <span className="font-mono text-xs text-white/40 shrink-0">
                      {card.num}
                    </span>
                    <div className="flex-1 max-w-lg">
                      <h3
                        className="text-xl md:text-2xl font-semibold text-white group-hover:text-blue-400 transition-colors duration-300"
                      >
                        {card.title}
                      </h3>
                      <p className="mt-3 text-sm md:text-base text-white/65 leading-relaxed">
                        {card.desc}
                      </p>
                      <Link
                        href={card.link.href}
                        className="inline-flex items-center gap-2 mt-4 text-sm text-white/40 hover:text-blue-400 transition-colors group/link"
                      >
                        {card.link.label}
                        <span className="inline-block transition-transform group-hover/link:translate-x-0.5">
                          →
                        </span>
                      </Link>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ TWO TRACKS — Bento 3:2 split ═══ */}
      <section
        id="tracks"
        className="scroll-mt-16 border-t border-white/[0.06] py-16 md:py-24"
      >
        <div className="px-6 md:px-12 lg:px-20">
          <Reveal>
            <p
              className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-8 md:mb-12`}
            >
              Two tracks
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 md:gap-4">
            {/* Builder — 3 cols */}
            <Reveal delay={80} className="md:col-span-3">
              <Link
                href="/curriculum/builder"
                className="block h-full"
                onMouseEnter={() => setHoveredTrack("builder")}
                onMouseLeave={() => setHoveredTrack(null)}
              >
                <div
                  className={`relative h-full min-h-[300px] md:min-h-[420px] p-8 md:p-10 rounded-xl border transition-all duration-400 flex flex-col justify-between ${
                    hoveredTrack === "builder"
                      ? "border-blue-500/30 bg-blue-500/[0.04] -translate-y-1 shadow-lg shadow-blue-500/5"
                      : hoveredTrack === "operator"
                        ? "border-white/[0.03] bg-transparent"
                        : "border-white/[0.08] bg-white/[0.02]"
                  }`}
                >
                  <div className="absolute top-6 right-8">
                    <span className="text-[7rem] md:text-[10rem] font-black leading-none text-white/[0.03] select-none">
                      B
                    </span>
                  </div>
                  <div>
                    <span
                      className={`inline-block text-xs font-mono ${accent.textMuted} mb-2`}
                    >
                      Builder Track
                    </span>
                  </div>
                  <div className="relative z-10">
                    <h3 className="text-2xl md:text-3xl font-bold text-white">
                      I have something I want to ship.
                    </h3>
                    <p className="mt-3 text-sm md:text-base text-white/65 max-w-sm">
                      An app, a product, a company. Validate your idea, build it
                      in public, and pitch at Demo Day.
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <span
                        className={`text-xs font-mono px-3 py-1 rounded-full ${accent.bgSubtle} ${accent.text}`}
                      >
                        Idea → working product
                      </span>
                      <span className="text-xs text-white/40">
                        Demo Day pitch
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            </Reveal>

            {/* Operator — 2 cols */}
            <Reveal delay={160} className="md:col-span-2">
              <Link
                href="/curriculum/operator"
                className="block h-full"
                onMouseEnter={() => setHoveredTrack("operator")}
                onMouseLeave={() => setHoveredTrack(null)}
              >
                <div
                  className={`relative h-full min-h-[300px] md:min-h-[420px] p-8 md:p-10 rounded-xl border transition-all duration-400 flex flex-col justify-between ${
                    hoveredTrack === "operator"
                      ? "border-blue-500/30 bg-blue-500/[0.04] -translate-y-1 shadow-lg shadow-blue-500/5"
                      : hoveredTrack === "builder"
                        ? "border-white/[0.03] bg-transparent"
                        : "border-white/[0.08] bg-white/[0.02]"
                  }`}
                >
                  <div className="absolute top-6 right-8">
                    <span className="text-[7rem] md:text-[10rem] font-black leading-none text-white/[0.03] select-none">
                      O
                    </span>
                  </div>
                  <div>
                    <span
                      className={`inline-block text-xs font-mono ${accent.textMuted} mb-2`}
                    >
                      Operator Track
                    </span>
                  </div>
                  <div className="relative z-10">
                    <h3 className="text-2xl md:text-3xl font-bold text-white">
                      I want to build something that changes how I work.
                    </h3>
                    <p className="mt-3 text-sm md:text-base text-white/65">
                      Automate a workflow, redesign a process, solve a problem
                      your team actually has. Ship it and show the impact.
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <span
                        className={`text-xs font-mono px-3 py-1 rounded-full ${accent.bgSubtle} ${accent.text}`}
                      >
                        Problem → measurable impact
                      </span>
                      <span className="text-xs text-white/40">
                        Demo Day showcase
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══ TIMELINE — Oversized dates ═══ */}
      <section
        id="timeline"
        className="scroll-mt-16 border-t border-white/[0.06] py-16 md:py-24"
      >
        <div className="px-6 md:px-12 lg:px-20">
          <Reveal>
            <p
              className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-10 md:mb-16`}
            >
              Cohort 1 · Spring 2026
            </p>
          </Reveal>

          {/* 5-week journey arc */}
          <Reveal delay={60}>
            <WeekJourney />
          </Reveal>

          {/* Desktop */}
          <div className="hidden md:block">
            <div className="flex">
              {timeline.map((t, i) => {
                const inner = (
                  <div
                    className={`group flex-1 border-l border-white/[0.06] pl-5 pr-3 py-2 transition-colors duration-300 ${
                      t.href ? "cursor-pointer hover:border-white/20" : ""
                    }`}
                  >
                    <p
                      className={`text-2xl lg:text-3xl font-bold tracking-tight transition-colors ${
                        t.highlight
                          ? "text-white"
                          : "text-white/40 group-hover:text-white/60"
                      }`}
                    >
                      {t.date}
                    </p>
                    <p
                      className={`mt-1 text-xs ${
                        t.highlight ? `${accent.text}` : "text-white/45"
                      }`}
                    >
                      {t.label}
                    </p>
                  </div>
                );
                return t.href ? (
                  t.href.startsWith("http") ? (
                    <a
                      key={i}
                      href={t.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1"
                    >
                      {inner}
                    </a>
                  ) : (
                    <Link key={i} href={t.href} className="flex-1">
                      {inner}
                    </Link>
                  )
                ) : (
                  <div key={i} className="flex-1">
                    {inner}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile */}
          <div className="md:hidden space-y-6">
            {timeline.map((t, i) => {
              const content = (
                <div className="flex items-baseline gap-5">
                  <span
                    className={`text-xl font-bold w-16 shrink-0 ${
                      t.highlight ? "text-white" : "text-white/55"
                    }`}
                  >
                    {t.date}
                  </span>
                  <span
                    className={`text-sm ${
                      t.highlight ? `${accent.text}` : "text-white/45"
                    }`}
                  >
                    {t.label}
                  </span>
                </div>
              );
              return t.href ? (
                t.href.startsWith("http") ? (
                  <a
                    key={i}
                    href={t.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {content}
                  </a>
                ) : (
                  <Link key={i} href={t.href}>
                    {content}
                  </Link>
                )
              ) : (
                <div key={i}>{content}</div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ FINAL CTA — Full-bleed split ═══ */}
      <section
        className="relative border-t border-white/[0.06] bg-white/[0.01] overflow-hidden"
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse at 30% 50%, rgba(59,130,246,0.06) 0%, transparent 60%)",
          }}
        />
        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left */}
          <div className="flex items-center px-6 md:px-12 lg:px-20 py-16 md:py-24">
            <Reveal>
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1] text-white">
                Ready to build
                <br />
                with the cohort?
              </h2>
            </Reveal>
          </div>

          {/* Right */}
          <div className="flex items-center px-6 md:px-12 lg:px-20 py-10 md:py-24 md:border-l border-white/[0.06]">
            <div className="max-w-md">
              <Reveal delay={80}>
                <p className="text-base text-white/65 leading-relaxed">
                  Five weeks, one project, a cohort pushing you forward. You
                  leave with something you shipped — not a certificate.
                </p>
              </Reveal>
              <Reveal delay={160}>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link
                    href="/apply"
                    className={`inline-flex items-center gap-2 text-sm font-medium text-white ${accent.bg} px-7 py-3 rounded-full hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] transition-all group`}
                  >
                    Join
                    <span className="inline-block transition-transform group-hover:translate-x-0.5">
                      →
                    </span>
                  </Link>
                  <Link
                    href="/curriculum"
                    className="text-sm text-white/65 hover:text-white transition-colors"
                  >
                    Curriculum
                  </Link>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ FOOTER ═══ */}
      <footer className="border-t border-white/[0.06] py-10 md:py-12">
        <div className="px-6 md:px-12 lg:px-20 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <p className="text-sm font-medium text-white/40">
              Buffalo Projects
            </p>
            <p className="mt-1 text-xs text-white/40">
              Buffalo, NY · Spring 2026
            </p>
          </div>
          <div className="flex flex-col items-start md:items-end gap-3">
            <p className="text-xs text-white/25 italic">
              Built by builders, for builders.
            </p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-white/40">
            <Link
              href="/curriculum"
              className="hover:text-white/50 transition-colors"
            >
              Curriculum
            </Link>
            <Link
              href="/apply"
              className="hover:text-white/50 transition-colors"
            >
              Join
            </Link>
            <Link
              href="/signin"
              className="hover:text-white/50 transition-colors"
            >
              Sign in
            </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
