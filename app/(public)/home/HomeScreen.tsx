"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";

function getTimeline() {
  const now = new Date();
  const infoOver = now > new Date("2026-03-13T23:59:59-05:00");
  const appsClosed = now > new Date("2026-03-14T23:59:59-05:00");
  const kickoffPast = now > new Date("2026-03-22T23:59:59-05:00");
  const demoPast = now > new Date("2026-04-26T23:59:59-05:00");

  type Item = {
    date: string;
    label: string;
    highlight: boolean;
    href: string | null;
    past?: boolean;
  };
  const items: Item[] = [];

  if (!appsClosed) {
    items.push({
      date: "Now",
      label: "Sign-ups open",
      highlight: false,
      href: "/apply",
    });
  }
  items.push({
    date: "Mar 13",
    label: infoOver ? "Info session done" : "Info Session",
    highlight: !infoOver,
    href: infoOver ? null : "/info-session",
    past: infoOver,
  });
  items.push({
    date: "Mar 14",
    label: appsClosed ? "Sign-ups closed" : "Sign-ups close",
    highlight: !appsClosed,
    href: appsClosed ? null : "/apply",
    past: appsClosed,
  });
  items.push({
    date: "Mar 22",
    label: "Kickoff",
    highlight: !kickoffPast,
    href: "/curriculum",
    past: kickoffPast,
  });
  items.push({
    date: "Apr 26",
    label: demoPast ? "Demo Day complete" : "Demo Day",
    highlight: !demoPast,
    href: null,
    past: demoPast,
  });
  return items;
}

function getWeekProgress() {
  const kickoff = new Date("2026-03-22");
  const now = new Date();
  const ms = 7 * 24 * 60 * 60 * 1000;
  return ["Idea", "Validate", "Build", "Refine", "Demo Day"].map((label, i) => {
    const start = new Date(kickoff.getTime() + i * ms);
    const end = new Date(start.getTime() + ms);
    return {
      label,
      isPast: now >= end,
      isCurrent: now >= start && now < end,
      weekNum: i + 1,
    };
  });
}

const accent = {
  text: "text-blue-400",
  textMuted: "text-blue-400/70",
  bg: "bg-blue-500",
  bgSubtle: "bg-blue-500/10",
  selection: "selection:bg-blue-400/20",
};
const S = "py-20 md:py-28 px-6 md:px-12 lg:px-20";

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

const tracks = [
  {
    id: "builder",
    cols: "md:col-span-3",
    href: "/curriculum/builder",
    letter: "B",
    trackLabel: "Builder Track",
    heading: "I have something I want to ship.",
    body: "An app, a product, a company. Validate your idea, build it in public, and pitch at Demo Day.",
    pill: "Idea \u2192 working product",
    meta: "Demo Day pitch",
  },
  {
    id: "operator",
    cols: "md:col-span-2",
    href: "/curriculum/operator",
    letter: "O",
    trackLabel: "Operator Track",
    heading: "I want to build something that changes how I work.",
    body: "Automate a workflow, redesign a process, solve a problem your team actually has. Ship it and show the impact.",
    pill: "Problem \u2192 measurable impact",
    meta: "Demo Day showcase",
  },
];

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
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setTimeout(() => setOn(true), delay);
          obs.unobserve(el);
        }
      },
      { threshold: 0.1 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [delay]);
  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out ${on ? "opacity-100 translate-y-0" : "opacity-90 translate-y-1"} ${className}`}
    >
      {children}
    </div>
  );
}

function TLink({
  href,
  children,
}: {
  href: string | null;
  children: ReactNode;
}) {
  if (!href) {
    return <>{children}</>;
  }
  if (href.startsWith("http")) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return <Link href={href}>{children}</Link>;
}

export function HomeScreen() {
  const [hovered, setHovered] = useState<string | null>(null);
  const weeks = getWeekProgress();
  const timeline = getTimeline();

  return (
    <div
      className={`bg-[#09090b] text-white ${accent.selection} overflow-x-hidden`}
    >
      {/* Hero */}
      <section className="relative min-h-[100svh] flex flex-col justify-center pt-24 md:pt-28 pb-10 md:pb-16 px-6 md:px-12 lg:px-20">
        <Reveal>
          <p
            className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-4`}
          >
            Open builder community · Buffalo, NY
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
              An open builder community where opportunities find you. Log what
              you ship, build your proof page, and connect with people who care.
            </p>
            <p className="mt-3 text-sm text-white/60">
              For founders, operators, and anyone building something real.
            </p>
          </Reveal>
          <Reveal delay={240}>
            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <Link
                href="/signup"
                className={`group flex items-center gap-2 text-sm font-medium text-white ${accent.bg} px-6 py-3 rounded-full hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] transition-all`}
              >
                Start building
                <span className="inline-block transition-transform group-hover:translate-x-0.5">
                  →
                </span>
              </Link>
              <Link
                href="/apply"
                className="text-sm text-white/50 hover:text-white/80 transition-colors py-3"
              >
                Join the next cohort →
              </Link>
              <Link
                href="/signin"
                className="text-sm text-white/50 hover:text-white/65 transition-colors py-3"
              >
                Sign in
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Philosophy */}
      <section className={`${S} border-t border-white/[0.06] bg-white/[0.01]`}>
        <div className="max-w-2xl mx-auto text-center">
          <Reveal>
            <h2 className="text-3xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05] text-white">
              Build in the open.
              <br />
              Get found.
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="mt-6 text-base md:text-lg leading-relaxed text-white/65">
              Buffalo Projects connects what you&apos;re building to people who
              care — mentors, employers, collaborators, and fellow builders.
              Ship milestones, build your proof page, and let opportunities come
              to you.
            </p>
          </Reveal>
          <Reveal delay={180}>
            <p className="mt-4 text-base md:text-lg text-white/65 font-medium">
              You bring the project. The community brings the momentum.
            </p>
          </Reveal>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className={`${S} scroll-mt-16 border-t border-white/[0.06]`}
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <Reveal>
          <p
            className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-4`}
          >
            How it works
          </p>
          <p className="text-sm text-white/60 max-w-sm leading-relaxed mb-12 md:mb-16">
            Weekly sessions. Daily office hours. Mentors when you need them.
          </p>
        </Reveal>
        <div className="max-w-2xl">
          {layers.map((c, i) => (
            <Reveal key={c.num} delay={i * 80}>
              <div
                className={`group py-8 md:py-10 ${i < layers.length - 1 ? "border-b border-white/[0.06]" : ""}`}
              >
                <div className="flex items-baseline gap-5 md:gap-8">
                  <span className="font-mono text-xs text-white/40 shrink-0">
                    {c.num}
                  </span>
                  <div className="flex-1">
                    <h3 className="text-xl md:text-2xl font-semibold text-white group-hover:text-blue-400 transition-colors duration-300">
                      {c.title}
                    </h3>
                    <p className="mt-3 text-sm md:text-base text-white/65 leading-relaxed">
                      {c.desc}
                    </p>
                    <Link
                      href={c.link.href}
                      className="inline-flex items-center gap-2 mt-4 py-3 text-sm text-white/40 hover:text-blue-400 transition-colors group/link"
                    >
                      {c.link.label}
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
      </section>

      {/* Tracks */}
      <section
        id="tracks"
        className={`${S} scroll-mt-16 border-t border-white/[0.06] bg-white/[0.01]`}
      >
        <Reveal>
          <p
            className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-8 md:mb-12`}
          >
            Two tracks
          </p>
        </Reveal>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 md:gap-4">
          {tracks.map((t, idx) => (
            <Reveal key={t.id} delay={idx * 80 + 80} className={t.cols}>
              <Link
                href={t.href}
                className="block h-full"
                onMouseEnter={() => setHovered(t.id)}
                onMouseLeave={() => setHovered(null)}
              >
                <div
                  className={`relative h-full min-h-[300px] md:min-h-[420px] p-8 md:p-10 rounded-xl border transition-all duration-400 flex flex-col justify-between ${
                    hovered === t.id
                      ? "border-blue-500/30 bg-blue-500/[0.04] -translate-y-1 shadow-lg shadow-blue-500/5"
                      : hovered && hovered !== t.id
                        ? "border-white/[0.03] bg-transparent"
                        : "border-white/[0.08] bg-white/[0.02]"
                  }`}
                >
                  <div className="absolute top-6 right-8">
                    <span className="text-[7rem] md:text-[10rem] font-black leading-none text-white/[0.03] select-none">
                      {t.letter}
                    </span>
                  </div>
                  <div>
                    <span
                      className={`inline-block text-xs font-mono ${accent.textMuted} mb-2`}
                    >
                      {t.trackLabel}
                    </span>
                  </div>
                  <div className="relative z-10">
                    <h3 className="text-2xl md:text-3xl font-bold text-white">
                      {t.heading}
                    </h3>
                    <p className="mt-3 text-sm md:text-base text-white/65 max-w-sm">
                      {t.body}
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <span
                        className={`text-xs font-mono px-3 py-1 rounded-full ${accent.bgSubtle} ${accent.text}`}
                      >
                        {t.pill}
                      </span>
                      <span className="text-xs text-white/40">{t.meta}</span>
                    </div>
                  </div>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Timeline */}
      <section
        id="timeline"
        className={`${S} scroll-mt-16 border-t border-white/[0.06]`}
      >
        <Reveal>
          <p
            className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-10 md:mb-14`}
          >
            Cohort 1 · Spring 2026
          </p>
        </Reveal>
        {/* 5-week journey arc */}
        <Reveal delay={60}>
          <div className="mb-12 md:mb-16">
            <div className="flex items-center gap-0 max-w-xl mx-auto">
              {weeks.map((w, i) => (
                <div
                  key={w.weekNum}
                  className="flex items-center flex-1 last:flex-none"
                >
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
                      className={`text-[10px] md:text-xs font-mono whitespace-nowrap ${w.isPast || w.isCurrent ? "text-blue-400" : "text-white/30"}`}
                    >
                      {w.label}
                    </span>
                  </div>
                  {i < weeks.length - 1 && (
                    <div
                      className={`flex-1 h-0.5 mx-1 ${w.isPast ? "bg-blue-500/60" : "bg-white/[0.08]"}`}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </Reveal>
        {/* Date milestones */}
        <Reveal delay={120}>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-y-6 gap-x-4">
            {timeline.map((t, i) => (
              <TLink key={i} href={t.href}>
                <div
                  className={`border-l border-white/[0.06] pl-4 py-1 transition-colors ${t.href ? "cursor-pointer hover:border-white/20" : ""}`}
                >
                  <p
                    className={`text-xl md:text-2xl font-bold tracking-tight ${t.highlight ? "text-white" : "text-white/40"}`}
                  >
                    {t.date}
                  </p>
                  <p
                    className={`mt-1 text-xs ${t.highlight ? accent.text : "text-white/45"}`}
                  >
                    {t.label}
                  </p>
                </div>
              </TLink>
            ))}
          </div>
        </Reveal>
      </section>

      {/* CTA */}
      <section className="relative border-t border-white/[0.06] bg-white/[0.01] overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse at 30% 50%, rgba(59,130,246,0.06) 0%, transparent 60%)",
          }}
        />
        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className={`flex items-center ${S}`}>
            <Reveal>
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1] text-white">
                Start building
                <br />
                today.
              </h2>
            </Reveal>
          </div>
          <div
            className={`flex items-center ${S} md:border-l border-white/[0.06]`}
          >
            <div className="max-w-md">
              <Reveal delay={80}>
                <p className="text-base text-white/65 leading-relaxed">
                  Sign up in 30 seconds. Log what you ship. Build your proof
                  page. No invite needed — start whenever you&apos;re ready.
                </p>
              </Reveal>
              <Reveal delay={160}>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link
                    href="/signup"
                    className={`inline-flex items-center gap-2 text-sm font-medium text-white ${accent.bg} px-7 py-3 rounded-full hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] transition-all group`}
                  >
                    Start building
                    <span className="inline-block transition-transform group-hover:translate-x-0.5">
                      →
                    </span>
                  </Link>
                  <Link
                    href="/apply"
                    className="text-sm text-white/65 hover:text-white transition-colors py-3"
                  >
                    Join the next cohort →
                  </Link>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] py-10 md:py-12 px-6 md:px-12 lg:px-20">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <p className="text-sm font-medium text-white/40">
              Buffalo Projects
            </p>
            <p className="mt-1 text-xs text-white/40">Buffalo, NY</p>
          </div>
          <div className="flex flex-col items-start md:items-end gap-3">
            <p className="text-xs text-white/25 italic">
              Built by builders, for builders.
            </p>
            <div className="flex flex-wrap gap-x-6 text-xs text-white/40">
              <Link
                href="/builders"
                className="hover:text-white/50 transition-colors py-3.5"
              >
                Builders
              </Link>
              <Link
                href="/opportunities"
                className="hover:text-white/50 transition-colors py-3.5"
              >
                Opportunities
              </Link>
              <Link
                href="/curriculum"
                className="hover:text-white/50 transition-colors py-3.5"
              >
                Curriculum
              </Link>
              <Link
                href="/signup"
                className="hover:text-white/50 transition-colors py-3.5"
              >
                Start building
              </Link>
              <Link
                href="/signin"
                className="hover:text-white/50 transition-colors py-3.5"
              >
                Sign in
              </Link>
              <a
                href="https://github.com/rhinehart514/Buffalo-Projects"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white/50 transition-colors py-3.5"
              >
                GitHub
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
