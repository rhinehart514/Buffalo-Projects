"use client";

import Link from "next/link";

import {
  ScrollReveal,
  ScrollRevealList,
  ScrollRevealItem,
  RevealText,
} from "@/components/motion";
import { Card } from "@/components/unified";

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

const navLinks = [
  { label: "How it Works", id: "how-it-works" },
  { label: "Tracks", id: "tracks" },
  { label: "Timeline", id: "timeline" },
  { label: "Curriculum", href: "/curriculum" },
  { label: "Mentor", href: "/mentor" },
];

const layers = [
  {
    num: "01",
    title: "Curriculum",
    desc: "10 weeks of frameworks, readings, and assignments. Online. Public. Take what you want.",
    link: { label: "Read it →", href: "/curriculum" },
  },
  {
    num: "02",
    title: "Workshops",
    desc: "Live sessions led by people who\u2019ve done the thing. Open to anyone. Recorded.",
    link: { label: "Become a mentor →", href: "/mentor" },
  },
  {
    num: "03",
    title: "Cohort",
    desc: "10 weeks. Small pods. Weekly accountability. Ends with Demo Day. This is the commitment layer.",
    link: { label: "Apply →", href: "/apply" },
  },
];

export function HomeScreen() {
  return (
    <div className="bg-black text-white selection:bg-[#3B82F6]/30">
      {/* ═══ HERO ═══ */}
      <section className="relative flex min-h-[90vh] flex-col items-center justify-center px-6 bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.06)_0%,transparent_60%)]">
        <div className="text-center">
          <RevealText
            delay={0.1}
            className="text-5xl font-bold tracking-tight text-white md:text-8xl"
          >
            Buffalo Projects
          </RevealText>
          <RevealText
            delay={0.3}
            className="mx-auto mt-8 max-w-lg text-xl leading-relaxed text-white/60"
          >
            Everyone can build now. Nobody teaches you what to build,
            <br className="hidden sm:block" />
            or how to get it to people who care.
          </RevealText>
          <RevealText
            delay={0.5}
            className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
          >
            <Link
              href="/apply"
              className="rounded-full bg-[#3B82F6] px-8 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#2563EB] hover:shadow-[0_0_24px_rgba(59,130,246,0.25)]"
            >
              Apply for Cohort 1
            </Link>
            <Link
              href="/curriculum"
              className="rounded-full border border-white/[0.15] px-8 py-3.5 text-sm text-white/80 transition-all hover:border-white/[0.3] hover:text-white"
            >
              Read the Curriculum
            </Link>
          </RevealText>
          <RevealText delay={0.7} className="mt-8 text-sm text-white/30">
            Spring 2026 · Buffalo, NY · Always free
          </RevealText>
        </div>
      </section>

      {/* ═══ QUICK NAV ═══ */}
      <nav className="sticky top-0 z-40 border-b border-white/[0.06] bg-black/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center gap-1 overflow-x-auto px-6 py-3 scrollbar-hide">
          {navLinks.map((link) =>
            "href" in link && link.href ? (
              <Link
                key={link.label}
                href={link.href}
                className="shrink-0 rounded-full px-4 py-1.5 text-sm text-white/40 transition-colors hover:bg-white/[0.05] hover:text-white/70"
              >
                {link.label}
              </Link>
            ) : (
              <button
                key={link.label}
                onClick={() => {
                  const el = document.getElementById(
                    (link as { id: string }).id,
                  );
                  if (el) {
                    el.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
                className="shrink-0 rounded-full px-4 py-1.5 text-sm text-white/40 transition-colors hover:bg-white/[0.05] hover:text-white/70"
              >
                {link.label}
              </button>
            ),
          )}
          <Link
            href="/apply"
            className="ml-auto shrink-0 rounded-full bg-[#3B82F6] px-5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#2563EB]"
          >
            Apply
          </Link>
        </div>
      </nav>

      {/* ═══ THE PROBLEM ═══ */}
      <section className="border-t border-white/[0.06] py-20 md:py-28">
        <div className="mx-auto max-w-5xl px-6">
          <ScrollReveal>
            <h2 className="text-3xl font-semibold tracking-tight text-white md:text-5xl">
              Building is the easy part.
            </h2>
          </ScrollReveal>
          <ScrollReveal delay={0.1}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/50">
              AI tools let anyone ship a product in a weekend. The bottleneck
              moved. It&rsquo;s not code anymore &mdash; it&rsquo;s taste,
              distribution, and judgment. Knowing what&rsquo;s worth making.
              Getting it in front of people. Listening to what they tell you.
            </p>
          </ScrollReveal>
          <ScrollReveal delay={0.2}>
            <p className="mt-4 text-lg text-white/70">
              Nobody&rsquo;s teaching that well. We&rsquo;re trying to.
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══ HOW IT WORKS ═══ */}
      <section
        id="how-it-works"
        className="scroll-mt-16 border-t border-white/[0.06] py-20 md:py-28"
      >
        <div className="mx-auto max-w-5xl px-6">
          <ScrollReveal>
            <p className="text-sm uppercase tracking-wider text-white/30">
              How it works
            </p>
          </ScrollReveal>
          <ScrollRevealList
            staggerDelay={0.12}
            className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3"
          >
            {layers.map((card) => (
              <ScrollRevealItem key={card.num}>
                <Card className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-8 transition-all duration-300 hover:border-white/[0.15]">
                  <p className="font-mono text-sm text-[#3B82F6]">{card.num}</p>
                  <h3 className="mt-3 text-xl font-semibold text-white">
                    {card.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-white/50">
                    {card.desc}
                  </p>
                  <Link
                    href={card.link.href}
                    className="mt-4 inline-block text-sm text-[#3B82F6] transition-colors hover:text-[#60A5FA]"
                  >
                    {card.link.label}
                  </Link>
                </Card>
              </ScrollRevealItem>
            ))}
          </ScrollRevealList>
        </div>
      </section>

      {/* ═══ TWO TRACKS ═══ */}
      <section
        id="tracks"
        className="scroll-mt-16 border-t border-white/[0.06] py-20 md:py-28"
      >
        <div className="mx-auto max-w-5xl px-6">
          <ScrollReveal>
            <p className="text-sm uppercase tracking-wider text-white/30">
              Two tracks
            </p>
          </ScrollReveal>
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
            <ScrollReveal delay={0.1}>
              <Link href="/curriculum/builder" className="block h-full">
                <Card className="h-full rounded-xl border border-white/[0.08] border-l-2 border-l-[#3B82F6] bg-white/[0.02] p-8 transition-all duration-300 hover:border-white/[0.15] hover:border-l-[#3B82F6]">
                  <h3 className="text-2xl font-semibold text-white">Builder</h3>
                  <p className="mt-3 text-white/50">
                    You&rsquo;re making something. An app, a tool, a company.
                  </p>
                  <p className="mt-4 text-sm font-medium text-[#3B82F6]">
                    Goal: 100 real users by Week 10.
                  </p>
                  <p className="mt-1 text-sm text-white/40">
                    Ends at Demo Day.
                  </p>
                  <p className="mt-4 text-sm text-[#3B82F6]">View syllabus →</p>
                </Card>
              </Link>
            </ScrollReveal>
            <ScrollReveal delay={0.2}>
              <Link href="/curriculum/operator" className="block h-full">
                <Card className="h-full rounded-xl border border-white/[0.08] border-l-2 border-l-[#3B82F6] bg-white/[0.02] p-8 transition-all duration-300 hover:border-white/[0.15] hover:border-l-[#3B82F6]">
                  <h3 className="text-2xl font-semibold text-white">
                    Operator
                  </h3>
                  <p className="mt-3 text-white/50">
                    You want to be dangerous with AI. Vibe coding, agents,
                    automation.
                  </p>
                  <p className="mt-4 text-sm font-medium text-[#3B82F6]">
                    Goal: a portfolio project that proves it.
                  </p>
                  <p className="mt-1 text-sm text-white/40">
                    Ends at Portfolio Showcase.
                  </p>
                  <p className="mt-4 text-sm text-[#3B82F6]">View syllabus →</p>
                </Card>
              </Link>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ═══ TIMELINE ═══ */}
      <section
        id="timeline"
        className="scroll-mt-16 border-t border-white/[0.06] py-20 md:py-28"
      >
        <div className="mx-auto max-w-5xl px-6">
          <ScrollReveal>
            <p className="text-sm uppercase tracking-wider text-white/30">
              Cohort 1 · Spring 2026
            </p>
          </ScrollReveal>

          {/* Desktop horizontal */}
          <ScrollReveal delay={0.15}>
            <div className="mt-16 hidden md:block">
              <div className="relative">
                <div className="absolute left-0 right-0 top-[3px] h-px bg-white/[0.08]" />
                <div className="flex justify-between">
                  {timeline.map((t) => {
                    const Wrap = t.href ? "a" : "div";
                    return (
                      <Wrap
                        key={t.date + t.label}
                        {...(t.href ? { href: t.href } : {})}
                        className={
                          "relative flex flex-col items-center" +
                          (t.href
                            ? " cursor-pointer transition-opacity hover:opacity-80"
                            : "")
                        }
                      >
                        <div
                          className={`relative z-10 h-2 w-2 rounded-full ${
                            t.highlight ? "bg-[#3B82F6]" : "bg-white/20"
                          }`}
                        />
                        <p
                          className={`mt-3 font-mono text-sm ${t.highlight ? "text-[#3B82F6]" : "text-white/60"}`}
                        >
                          {t.date}
                        </p>
                        <p
                          className={`mt-1 text-sm ${t.highlight ? "text-[#3B82F6]" : "text-white/40"}`}
                        >
                          {t.label}
                        </p>
                      </Wrap>
                    );
                  })}
                </div>
              </div>
            </div>
          </ScrollReveal>

          {/* Mobile vertical */}
          <ScrollReveal delay={0.15}>
            <div className="mt-12 md:hidden">
              <div className="relative ml-1">
                <div className="absolute bottom-0 left-[3px] top-0 w-px bg-white/[0.08]" />
                <div className="space-y-8">
                  {timeline.map((t) => (
                    <div
                      key={t.date + t.label}
                      className="relative flex items-start gap-6 pl-8"
                    >
                      <div
                        className={`absolute left-0 top-1.5 h-2 w-2 rounded-full ${
                          t.highlight ? "bg-[#3B82F6]" : "bg-white/20"
                        }`}
                      />
                      <div>
                        <p
                          className={`font-mono text-sm ${t.highlight ? "text-[#3B82F6]" : "text-white/60"}`}
                        >
                          {t.date}
                        </p>
                        <p
                          className={`text-sm ${t.highlight ? "text-[#3B82F6]" : "text-white/40"}`}
                        >
                          {t.label}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══ MENTORS ═══ */}
      <section className="border-t border-white/[0.06] py-20 md:py-28">
        <div className="mx-auto max-w-5xl px-6">
          <ScrollReveal>
            <h2 className="text-3xl font-semibold text-white md:text-4xl">
              Know something worth teaching?
            </h2>
          </ScrollReveal>
          <ScrollReveal delay={0.1}>
            <p className="mt-4 max-w-xl text-lg text-white/50">
              Mentors lead workshops on what they&rsquo;re good at. One session
              or ongoing. You pick the topic, you pick the day.
            </p>
          </ScrollReveal>
          <ScrollReveal delay={0.2}>
            <div className="mt-8">
              <Link
                href="/mentor"
                className="inline-block rounded-full border border-white/[0.15] px-8 py-3.5 text-sm text-white/80 transition-all hover:border-white/[0.3] hover:text-white"
              >
                Become a Mentor
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══ FOOTER ═══ */}
      <footer className="border-t border-white/[0.06] py-16">
        <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-sm text-white/30">Buffalo Projects</p>
            <p className="mt-1 text-sm text-white/30">Buffalo, NY</p>
          </div>
          <div className="flex flex-wrap gap-6 text-sm text-white/30">
            <Link
              href="/curriculum"
              className="transition-colors hover:text-white/60"
            >
              Curriculum
            </Link>
            <Link
              href="/apply"
              className="transition-colors hover:text-white/60"
            >
              Apply
            </Link>
            <Link
              href="/mentor"
              className="transition-colors hover:text-white/60"
            >
              Mentor
            </Link>
            <a
              href="https://discord.gg/buffaloprojects"
              className="transition-colors hover:text-white/60"
            >
              Discord
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
