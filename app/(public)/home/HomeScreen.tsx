"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";

const timeline = [
  { date: "Now", label: "Applications open", highlight: false, href: "/apply" },
  { date: "Mar 4", label: "Info Session", highlight: false, href: null },
  { date: "Mar 11", label: "Info Session", highlight: false, href: null },
  {
    date: "Mar 14",
    label: "Applications close",
    highlight: false,
    href: "/apply",
  },
  { date: "Mar 22", label: "Kickoff", highlight: true, href: "/curriculum" },
  { date: "May 17", label: "Demo Day", highlight: true, href: null },
];

const layers = [
  {
    num: "01",
    title: "Curriculum",
    desc: "10 weeks of frameworks, readings, and assignments. Online. Public. Take what you want.",
    link: { label: "Read it", href: "/curriculum" },
  },
  {
    num: "02",
    title: "Workshops",
    desc: "Live sessions led by people who\u2019ve done the thing. Open to anyone. Recorded.",
    link: { label: "Become a mentor", href: "/mentor" },
  },
  {
    num: "03",
    title: "Cohort",
    desc: "10 weeks. Small pods. Weekly accountability. Ends with Demo Day. This is the commitment layer.",
    link: { label: "Apply", href: "/apply" },
  },
];

function useScrollReveal(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) { return; }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold }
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
  as: Tag = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "p" | "h2" | "h3" | "span" | "section";
}) {
  const { ref, visible } = useScrollReveal(0.1);
  return (
    <Tag
      ref={ref}
      className={`transition-all duration-700 ease-out ${
        visible
          ? "opacity-100 translate-y-0"
          : "opacity-0 translate-y-6"
      } ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}

export function HomeScreen() {
  const [hoveredTrack, setHoveredTrack] = useState<string | null>(null);

  return (
    <div className="bg-black text-white selection:bg-amber-400/20 overflow-x-hidden">
      {/* ═══ HERO — Left-aligned, massive type, asymmetric ═══ */}
      <section className="relative min-h-[100svh] flex flex-col justify-end pb-12 md:pb-20">
        {/* Top bar */}
        <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 md:px-12 py-6 z-10">
          <span className="text-sm font-mono text-white/40 tracking-wider">
            Buffalo, NY
          </span>
          <div className="flex items-center gap-6">
            <Link
              href="/curriculum"
              className="text-sm text-white/40 hover:text-white transition-colors hidden sm:block"
            >
              Curriculum
            </Link>
            <Link
              href="/mentor"
              className="text-sm text-white/40 hover:text-white transition-colors hidden sm:block"
            >
              Mentor
            </Link>
            <Link
              href="/apply"
              className="text-sm font-medium text-black bg-white px-5 py-2 rounded-full hover:bg-white/90 transition-colors"
            >
              Apply
            </Link>
          </div>
        </div>

        {/* Main hero content — pushed left */}
        <div className="px-6 md:px-12 lg:px-20">
          <Reveal>
            <p className="font-mono text-xs tracking-[0.3em] uppercase text-amber-400/70 mb-6">
              Spring 2026 · Cohort 1 · Always free
            </p>
          </Reveal>
          <Reveal delay={100}>
            <h1 className="text-[clamp(3rem,10vw,8rem)] font-bold leading-[0.9] tracking-tight max-w-5xl">
              Buffalo
              <br />
              <span className="text-white/20">Projects</span>
            </h1>
          </Reveal>
          <div className="mt-8 md:mt-12 flex flex-col md:flex-row md:items-end md:justify-between gap-8 max-w-6xl">
            <Reveal delay={200}>
              <p className="text-lg md:text-xl text-white/50 max-w-md leading-relaxed">
                Everyone can build now. Nobody teaches you what to build, or how
                to get it to people who care.
              </p>
            </Reveal>
            <Reveal delay={300}>
              <div className="flex items-center gap-4">
                <Link
                  href="/apply"
                  className="group flex items-center gap-3 text-sm font-medium text-white border border-white/20 px-6 py-3 rounded-full hover:bg-white hover:text-black transition-all duration-300"
                >
                  Apply for Cohort 1
                  <span className="inline-block transition-transform group-hover:translate-x-1">
                    →
                  </span>
                </Link>
                <Link
                  href="/curriculum"
                  className="text-sm text-white/40 hover:text-white/70 transition-colors underline underline-offset-4 decoration-white/10 hover:decoration-white/30"
                >
                  Read the curriculum
                </Link>
              </div>
            </Reveal>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-6 right-6 md:right-12">
          <div className="w-px h-12 bg-gradient-to-b from-transparent to-white/20" />
        </div>
      </section>

      {/* ═══ THE PROBLEM — Offset right, dramatic pull-quote feel ═══ */}
      <section className="py-24 md:py-40 border-t border-white/[0.04]">
        <div className="px-6 md:px-12 lg:px-20">
          <div className="md:ml-[20%] lg:ml-[30%] max-w-2xl">
            <Reveal>
              <h2 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.05]">
                Building is
                <br />
                the easy part.
              </h2>
            </Reveal>
            <Reveal delay={150}>
              <p className="mt-8 text-lg leading-relaxed text-white/40">
                AI tools let anyone ship a product in a weekend. The bottleneck
                moved. It&rsquo;s not code anymore&mdash;it&rsquo;s taste,
                distribution, and judgment. Knowing what&rsquo;s worth making.
                Getting it in front of people. Listening to what they tell you.
              </p>
            </Reveal>
            <Reveal delay={250}>
              <p className="mt-6 text-lg text-white/70 font-medium">
                Nobody&rsquo;s teaching that well. We&rsquo;re trying to.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══ HOW IT WORKS — Sticky label + stacked cards ═══ */}
      <section id="how-it-works" className="scroll-mt-16 border-t border-white/[0.04]">
        <div className="md:grid md:grid-cols-12 min-h-screen">
          {/* Left sticky label */}
          <div className="md:col-span-4 lg:col-span-3 px-6 md:px-12 py-16 md:py-24">
            <div className="md:sticky md:top-24">
              <Reveal>
                <p className="font-mono text-xs tracking-[0.3em] uppercase text-amber-400/70">
                  How it works
                </p>
              </Reveal>
              <Reveal delay={100}>
                <p className="mt-4 text-sm text-white/30 max-w-xs leading-relaxed">
                  Three layers. Use one, use all three. The curriculum is free
                  and public. The cohort is where the real work happens.
                </p>
              </Reveal>
            </div>
          </div>

          {/* Right — cards */}
          <div className="md:col-span-8 lg:col-span-9 border-l border-white/[0.04] px-6 md:px-12 lg:px-20 py-16 md:py-24 space-y-0">
            {layers.map((card, i) => (
              <Reveal key={card.num} delay={i * 100}>
                <div
                  className={`group py-10 md:py-16 ${
                    i < layers.length - 1
                      ? "border-b border-white/[0.06]"
                      : ""
                  }`}
                >
                  <div className="flex items-baseline gap-6 md:gap-10">
                    <span className="font-mono text-sm text-white/15 shrink-0">
                      {card.num}
                    </span>
                    <div className="flex-1 max-w-lg">
                      <h3 className="text-2xl md:text-3xl font-semibold text-white group-hover:text-amber-400/90 transition-colors duration-300">
                        {card.title}
                      </h3>
                      <p className="mt-4 text-white/40 leading-relaxed">
                        {card.desc}
                      </p>
                      <Link
                        href={card.link.href}
                        className="inline-flex items-center gap-2 mt-6 text-sm text-white/50 hover:text-white transition-colors group/link"
                      >
                        {card.link.label}
                        <span className="inline-block transition-transform group-hover/link:translate-x-1">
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

      {/* ═══ TWO TRACKS — Asymmetric split, one card dominates ═══ */}
      <section
        id="tracks"
        className="scroll-mt-16 border-t border-white/[0.04] py-20 md:py-32"
      >
        <div className="px-6 md:px-12 lg:px-20">
          <Reveal>
            <p className="font-mono text-xs tracking-[0.3em] uppercase text-amber-400/70 mb-12 md:mb-20">
              Two tracks
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 md:gap-6">
            {/* Builder — takes 3 cols */}
            <Reveal delay={100} className="md:col-span-3">
              <Link
                href="/curriculum/builder"
                className="block h-full"
                onMouseEnter={() => setHoveredTrack("builder")}
                onMouseLeave={() => setHoveredTrack(null)}
              >
                <div
                  className={`relative h-full min-h-[280px] md:min-h-[400px] p-8 md:p-12 rounded-2xl border transition-all duration-500 flex flex-col justify-end ${
                    hoveredTrack === "builder"
                      ? "border-white/20 bg-white/[0.03]"
                      : hoveredTrack === "operator"
                      ? "border-white/[0.04] bg-transparent"
                      : "border-white/[0.08] bg-white/[0.02]"
                  }`}
                >
                  <div className="absolute top-8 md:top-12 right-8 md:right-12">
                    <span className="text-[8rem] md:text-[12rem] font-bold leading-none text-white/[0.03] select-none">
                      B
                    </span>
                  </div>
                  <div className="relative z-10">
                    <h3 className="text-3xl md:text-4xl font-bold text-white">
                      Builder
                    </h3>
                    <p className="mt-3 text-white/40 max-w-sm">
                      You&rsquo;re making something. An app, a tool, a company.
                    </p>
                    <div className="mt-6 flex items-center gap-4">
                      <span className="text-sm font-mono text-amber-400/80">
                        Goal: 100 real users by Week 10
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-white/25">
                      Ends at Demo Day
                    </p>
                  </div>
                </div>
              </Link>
            </Reveal>

            {/* Operator — takes 2 cols */}
            <Reveal delay={200} className="md:col-span-2">
              <Link
                href="/curriculum/operator"
                className="block h-full"
                onMouseEnter={() => setHoveredTrack("operator")}
                onMouseLeave={() => setHoveredTrack(null)}
              >
                <div
                  className={`relative h-full min-h-[280px] md:min-h-[400px] p-8 md:p-12 rounded-2xl border transition-all duration-500 flex flex-col justify-end ${
                    hoveredTrack === "operator"
                      ? "border-white/20 bg-white/[0.03]"
                      : hoveredTrack === "builder"
                      ? "border-white/[0.04] bg-transparent"
                      : "border-white/[0.08] bg-white/[0.02]"
                  }`}
                >
                  <div className="absolute top-8 md:top-12 right-8 md:right-12">
                    <span className="text-[8rem] md:text-[12rem] font-bold leading-none text-white/[0.03] select-none">
                      O
                    </span>
                  </div>
                  <div className="relative z-10">
                    <h3 className="text-3xl md:text-4xl font-bold text-white">
                      Operator
                    </h3>
                    <p className="mt-3 text-white/40">
                      You want to be dangerous with AI. Vibe coding, agents,
                      automation.
                    </p>
                    <div className="mt-6">
                      <span className="text-sm font-mono text-amber-400/80">
                        Goal: a portfolio project that proves it
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-white/25">
                      Ends at Portfolio Showcase
                    </p>
                  </div>
                </div>
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══ TIMELINE — Oversized dates, horizontal on desktop ═══ */}
      <section
        id="timeline"
        className="scroll-mt-16 border-t border-white/[0.04] py-20 md:py-32 overflow-hidden"
      >
        <div className="px-6 md:px-12 lg:px-20">
          <Reveal>
            <p className="font-mono text-xs tracking-[0.3em] uppercase text-amber-400/70 mb-16 md:mb-24">
              Cohort 1 · Spring 2026
            </p>
          </Reveal>

          {/* Desktop: horizontal layout with oversized dates */}
          <div className="hidden md:block">
            <div className="flex gap-0">
              {timeline.map((t, i) => {
                const isClickable = !!t.href;
                const inner = (
                  <div
                    className={`group flex-1 border-l border-white/[0.06] pl-6 pr-4 py-2 transition-colors duration-300 ${
                      isClickable ? "cursor-pointer hover:border-white/20" : ""
                    }`}
                  >
                    <p
                      className={`text-3xl lg:text-4xl font-bold tracking-tight ${
                        t.highlight
                          ? "text-white"
                          : "text-white/20 group-hover:text-white/40"
                      } transition-colors`}
                    >
                      {t.date}
                    </p>
                    <p
                      className={`mt-2 text-sm ${
                        t.highlight ? "text-amber-400/70" : "text-white/30"
                      }`}
                    >
                      {t.label}
                    </p>
                  </div>
                );
                return t.href ? (
                  <Link key={i} href={t.href} className="flex-1">
                    {inner}
                  </Link>
                ) : (
                  <div key={i} className="flex-1">
                    {inner}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile: vertical with big dates */}
          <div className="md:hidden space-y-8">
            {timeline.map((t, i) => {
              const content = (
                <div className="flex items-baseline gap-6">
                  <span
                    className={`text-2xl font-bold w-16 shrink-0 ${
                      t.highlight ? "text-white" : "text-white/20"
                    }`}
                  >
                    {t.date}
                  </span>
                  <span
                    className={`text-sm ${
                      t.highlight ? "text-amber-400/70" : "text-white/40"
                    }`}
                  >
                    {t.label}
                  </span>
                </div>
              );
              return t.href ? (
                <Link key={i} href={t.href}>
                  {content}
                </Link>
              ) : (
                <div key={i}>{content}</div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ MENTOR CTA — Full-bleed split ═══ */}
      <section className="border-t border-white/[0.04]">
        <div className="grid grid-cols-1 md:grid-cols-2 min-h-[50vh]">
          {/* Left — big text */}
          <div className="flex items-center px-6 md:px-12 lg:px-20 py-20 md:py-32">
            <div>
              <Reveal>
                <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
                  Know something
                  <br />
                  worth teaching?
                </h2>
              </Reveal>
            </div>
          </div>

          {/* Right — details + CTA */}
          <div className="flex items-center px-6 md:px-12 lg:px-20 py-12 md:py-32 md:border-l border-white/[0.04]">
            <div className="max-w-md">
              <Reveal delay={100}>
                <p className="text-lg text-white/40 leading-relaxed">
                  Mentors lead workshops on what they&rsquo;re good at. One
                  session or ongoing. You pick the topic, you pick the day.
                </p>
              </Reveal>
              <Reveal delay={200}>
                <Link
                  href="/mentor"
                  className="inline-flex items-center gap-3 mt-10 text-sm font-medium text-black bg-white px-8 py-3.5 rounded-full hover:bg-white/90 transition-colors group"
                >
                  Become a Mentor
                  <span className="inline-block transition-transform group-hover:translate-x-1">
                    →
                  </span>
                </Link>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ FOOTER — Minimal, left-aligned ═══ */}
      <footer className="border-t border-white/[0.04] py-12 md:py-16">
        <div className="px-6 md:px-12 lg:px-20 flex flex-col md:flex-row md:items-end md:justify-between gap-8">
          <div>
            <p className="text-sm font-medium text-white/50">
              Buffalo Projects
            </p>
            <p className="mt-1 text-xs text-white/20">
              Buffalo, NY · Spring 2026
            </p>
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-xs text-white/25">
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
            <a
              href="https://discord.gg/buffaloprojects"
              className="hover:text-white/50 transition-colors"
            >
              Discord
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
