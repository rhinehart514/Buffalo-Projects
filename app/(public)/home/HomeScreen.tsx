"use client";

import Link from "next/link";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

/* ── Date-aware timeline ── */
function getTimeline() {
  const now = new Date();
  const infoSessionsOver = now > new Date("2026-03-11T23:59:59-05:00");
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
      label: "Applications open",
      highlight: false,
      href: "/apply",
    });
  }

  if (!infoSessionsOver) {
    items.push(
      {
        date: "Mar 4",
        label: "Info Session",
        highlight: false,
        href: "/info-session",
      },
      {
        date: "Mar 11",
        label: "Info Session",
        highlight: false,
        href: "/info-session",
      },
    );
  }

  items.push({
    date: "Mar 14",
    label: appsClose ? "Applications closed" : "Applications close",
    highlight: false,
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

  items.push({
    date: "May 17",
    label: "Demo Day",
    highlight: true,
    href: null,
  });

  return items;
}

const timeline = getTimeline();

const layers = [
  {
    num: "01",
    title: "Weekly Sessions",
    desc: "Once a week, the whole cohort meets. You share what you shipped, what broke, what you learned. The market is moving — so are the discussions.",
    link: { label: "See the curriculum", href: "/curriculum" },
  },
  {
    num: "02",
    title: "Daily Office Hours",
    desc: "Show up when you're stuck. Ask anything. Get unstuck fast and keep moving.",
    link: { label: "Become a mentor", href: "/mentor" },
  },
  {
    num: "03",
    title: "Mentor Days",
    desc: "Opt-in sessions on niche topics — VC day, international student adapting, OpenClaw setups, and more. Led by people doing the actual thing.",
    link: { label: "Lead a Mentor Day", href: "/mentor" },
  },
];

const INFO_SESSIONS_OVER = new Date() > new Date("2026-03-11T23:59:59-05:00");
const APPS_CLOSED = new Date() > new Date("2026-03-14T23:59:59-05:00");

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

function useScrollReveal(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, visible };
}

function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const { ref, visible } = useScrollReveal(0.1);
  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"
      } ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

const buildingExamples = [
  "An AI tutoring app for underserved schools",
  "A campus marketplace that actually works",
  "A workflow tool for student orgs",
  "An agent that automates grant applications",
  "A vibe-coded portfolio that builds itself",
  "A local business discovery app for Buffalo",
];

function SignupCounter() {
  const [count, setCount] = useState<number | null>(null);

  const fetchCount = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/counts");
      if (res.ok) {
        const data = (await res.json()) as { total: number };
        if (data.total > 0) {
          setCount(data.total);
        }
      }
    } catch {
      // fail silently
    }
  }, []);

  useEffect(() => {
    void fetchCount();
  }, [fetchCount]);

  if (!count) {
    return null;
  }

  return (
    <Reveal delay={300}>
      <div className="mt-6 flex items-center gap-3">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
        </span>
        <span className="text-sm text-white/40">
          <span className="text-white/60 font-medium">{count} builders</span>{" "}
          have signed up so far
        </span>
      </div>
    </Reveal>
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
        {/* Nav */}
        <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 md:px-12 py-5 z-10">
          <span className="text-sm font-mono text-white/45 tracking-wider">
            Buffalo, NY
          </span>
          <div className="flex items-center gap-6">
            <Link
              href="/curriculum"
              className="text-sm text-white/45 hover:text-white transition-colors hidden sm:block"
            >
              Curriculum
            </Link>
            {!INFO_SESSIONS_OVER && (
              <a
                href="/info-session"
                className="text-sm text-white/45 hover:text-white transition-colors hidden sm:block"
              >
                Info Session
              </a>
            )}
            <Link
              href="/mentor"
              className="text-sm text-white/45 hover:text-white transition-colors hidden sm:block"
            >
              Mentor
            </Link>
            <Link
              href="/apply"
              className={`text-sm font-medium text-white ${accent.bg} px-5 py-2 rounded-full hover:${accent.bgHover} transition-colors`}
            >
              Apply
            </Link>
          </div>
        </div>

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
              <span className={accent.text}>Projects</span>
            </h1>
          </Reveal>
          <div className="mt-8 md:mt-10 flex flex-col md:flex-row md:items-end md:justify-between gap-6 max-w-6xl">
            <Reveal delay={160}>
              <p className="text-base md:text-lg text-white/40 max-w-md leading-relaxed">
                Builders in Buffalo designing decentralized workflows together,
                in public, over five focused weeks.
              </p>
              <p className="mt-3 text-sm text-white/25">
                Small pods, limited spots. Cohort 1 won&rsquo;t run again.
              </p>
              <SignupCounter />
            </Reveal>
            <Reveal delay={240}>
              <div className="flex flex-wrap items-center gap-4 shrink-0">
                <Link
                  href={APPS_CLOSED ? "/curriculum" : "/apply"}
                  className={`group flex items-center gap-2 text-sm font-medium text-white ${accent.bg} px-6 py-3 rounded-full hover:brightness-110 transition-all`}
                >
                  {APPS_CLOSED ? "See the curriculum" : "Get in on Cohort 1"}
                  <span className="inline-block transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </Link>
                {!INFO_SESSIONS_OVER && (
                  <a
                    href="/info-session"
                    className="text-sm font-medium text-white/80 hover:text-white transition-colors"
                  >
                    Hear what it&apos;s about
                  </a>
                )}
                <Link
                  href="/curriculum"
                  className="text-sm text-white/50 hover:text-white/80 transition-colors"
                >
                  Read the 5-week curriculum
                </Link>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══ PHILOSOPHY — Offset right ═══ */}
      <section className="py-16 md:py-24 border-t border-white/[0.06]">
        <div className="px-6 md:px-12 lg:px-20">
          <div className="md:ml-[15%] lg:ml-[25%] max-w-2xl">
            <Reveal>
              <h2 className="text-3xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
                Started by builders.
                <br />
                For people building now.
              </h2>
            </Reveal>
            <Reveal delay={100}>
              <p className="mt-6 text-base md:text-lg leading-relaxed text-white/35">
                AI changes what&rsquo;s possible every few weeks. A group of
                students and builders in Buffalo got tired of figuring that out
                alone. So we started meeting. Shipping together. Arguing about
                what&rsquo;s worth making. This is that, structured.
              </p>
            </Reveal>
            <Reveal delay={180}>
              <p className="mt-4 text-base md:text-lg text-white/60 font-medium">
                You bring the project. Everyone else brings theirs.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══ HOW IT WORKS — Two-column sticky ═══ */}
      <section
        id="how-it-works"
        className="scroll-mt-16 border-t border-white/[0.06]"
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
                <p className="mt-3 text-sm text-white/25 max-w-xs leading-relaxed">
                  Weekly sessions where everyone ships and shares. Daily office
                  hours when you&rsquo;re stuck. Mentor Days when someone in the
                  network has something worth a room.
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
                    <span className="font-mono text-xs text-white/15 shrink-0">
                      {card.num}
                    </span>
                    <div className="flex-1 max-w-lg">
                      <h3
                        className={`text-xl md:text-2xl font-semibold text-white group-hover:${accent.text} transition-colors duration-300`}
                      >
                        {card.title}
                      </h3>
                      <p className="mt-3 text-sm md:text-base text-white/35 leading-relaxed">
                        {card.desc}
                      </p>
                      <Link
                        href={card.link.href}
                        className={`inline-flex items-center gap-2 mt-4 text-sm text-white/40 hover:${accent.text} transition-colors group/link`}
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
                      ? "border-blue-500/30 bg-blue-500/[0.04]"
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
                      Ship something real.
                    </h3>
                    <p className="mt-3 text-sm md:text-base text-white/35 max-w-sm">
                      You&rsquo;re making something. An app, a tool, a company.
                      Get to early traction in 5 weeks.
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <span
                        className={`text-xs font-mono px-3 py-1 rounded-full ${accent.bgSubtle} ${accent.text}`}
                      >
                        Ship momentum by Week 5
                      </span>
                      <span className="text-xs text-white/20">
                        Ends at Demo Day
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
                      ? "border-blue-500/30 bg-blue-500/[0.04]"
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
                      Be dangerous with AI.
                    </h3>
                    <p className="mt-3 text-sm md:text-base text-white/35">
                      Vibe coding, agents, automation. Build a portfolio project
                      that proves it.
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <span
                        className={`text-xs font-mono px-3 py-1 rounded-full ${accent.bgSubtle} ${accent.text}`}
                      >
                        Portfolio project
                      </span>
                      <span className="text-xs text-white/20">
                        Ends at Showcase
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══ WHAT PEOPLE ARE BUILDING ═══ */}
      <section className="border-t border-white/[0.06] py-16 md:py-24">
        <div className="px-6 md:px-12 lg:px-20">
          <Reveal>
            <p
              className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-8 md:mb-12`}
            >
              What people are building
            </p>
          </Reveal>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {buildingExamples.map((example, i) => (
              <Reveal key={example} delay={i * 60}>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6 hover:border-white/[0.12] transition-colors">
                  <p className="text-base text-white/60 leading-relaxed">
                    {example}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal delay={400}>
            <div className="mt-8 flex items-center gap-4">
              <Link
                href="/apply"
                className="text-sm text-white/30 hover:text-white/60 transition-colors"
              >
                What will yours be? →
              </Link>
            </div>
          </Reveal>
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
                          : "text-white/15 group-hover:text-white/30"
                      }`}
                    >
                      {t.date}
                    </p>
                    <p
                      className={`mt-1 text-xs ${
                        t.highlight ? `${accent.text}` : "text-white/25"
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
                      t.highlight ? "text-white" : "text-white/15"
                    }`}
                  >
                    {t.date}
                  </span>
                  <span
                    className={`text-sm ${
                      t.highlight ? `${accent.text}` : "text-white/30"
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

      {/* ═══ MENTOR CTA — Full-bleed split ═══ */}
      <section className="border-t border-white/[0.06]">
        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left */}
          <div className="flex items-center px-6 md:px-12 lg:px-20 py-16 md:py-24">
            <Reveal>
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1]">
                Something the
                <br />
                group should know?
              </h2>
            </Reveal>
          </div>

          {/* Right */}
          <div className="flex items-center px-6 md:px-12 lg:px-20 py-10 md:py-24 md:border-l border-white/[0.06]">
            <div className="max-w-md">
              <Reveal delay={80}>
                <p className="text-base text-white/35 leading-relaxed">
                  Mentor Days come from people in the network who have something
                  worth sharing — VC day, international student adapting,
                  OpenClaw setups. You pitch it, the group opts in.
                </p>
              </Reveal>
              <Reveal delay={160}>
                <Link
                  href="/mentor"
                  className={`inline-flex items-center gap-2 mt-8 text-sm font-medium text-white ${accent.bg} px-7 py-3 rounded-full hover:brightness-110 transition-all group`}
                >
                  Become a Mentor
                  <span className="inline-block transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </Link>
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
            <p className="mt-1 text-xs text-white/15">
              Buffalo, NY · Spring 2026
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-white/20">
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
              Apply
            </Link>
            <Link
              href="/mentor"
              className="hover:text-white/50 transition-colors"
            >
              Mentor
            </Link>
            {!INFO_SESSIONS_OVER && (
              <Link
                href="/info-session"
                className="hover:text-white/50 transition-colors"
              >
                Info Session
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
