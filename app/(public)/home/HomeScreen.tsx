"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { useEffect, useRef } from "react";

gsap.registerPlugin(ScrollTrigger);

const timeline = [
  { date: "Now", label: "Applications open", highlight: false },
  { date: "Mar 4", label: "Info Session", highlight: false },
  { date: "Mar 11", label: "Info Session", highlight: false },
  { date: "Mar 14", label: "Applications close", highlight: false },
  { date: "Mar 22", label: "Kickoff", highlight: true },
  { date: "May 17", label: "Demo Day", highlight: true },
];

export function HomeScreen() {
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mainRef.current) {
      return;
    }

    const ctx = gsap.context(() => {
      // Hero entrance
      const els = mainRef.current?.querySelectorAll(".hero-stagger");
      if (els?.length) {
        gsap.fromTo(
          els,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 1,
            stagger: 0.12,
            ease: "power3.out",
            delay: 0.3,
          },
        );
      }

      // Scroll-triggered sections
      gsap.utils.toArray<HTMLElement>(".fade-up").forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: "power3.out",
            scrollTrigger: { trigger: el, start: "top 85%", once: true },
          },
        );
      });
    }, mainRef);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={mainRef}
      className="bg-black text-white selection:bg-[#3B82F6]/30"
    >
      {/* ═══ HERO ═══ */}
      <section className="relative flex min-h-screen flex-col items-center justify-center px-6 bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.08)_0%,transparent_70%)]">
        <div className="text-center">
          <h1 className="hero-stagger text-5xl font-bold tracking-tight text-white opacity-0 md:text-8xl">
            Buffalo Projects
          </h1>
          <p className="hero-stagger mx-auto mt-8 max-w-lg text-xl text-white/60 opacity-0">
            Everyone can build now. Nobody teaches you what to build,
            <br className="hidden sm:block" />
            or how to get it to people who care.
          </p>
          <div className="hero-stagger mt-10 flex flex-col items-center gap-4 opacity-0 sm:flex-row sm:justify-center">
            <Link
              href="/apply"
              className="rounded-full bg-[#3B82F6] px-8 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#2563EB]"
            >
              Apply for Cohort 1
            </Link>
            <Link
              href="/curriculum"
              className="rounded-full border border-white/[0.15] px-8 py-3.5 text-sm text-white/80 transition-all hover:border-white/[0.3]"
            >
              Read the Curriculum
            </Link>
          </div>
          <p className="hero-stagger mt-8 text-sm text-white/30 opacity-0">
            Spring 2026 · Buffalo, NY · Always free
          </p>
        </div>
      </section>

      {/* ═══ THE PROBLEM ═══ */}
      <section className="border-t border-white/[0.06] py-20 md:py-28">
        <div className="mx-auto max-w-5xl px-6">
          <h2 className="fade-up text-3xl font-semibold tracking-tight text-white md:text-5xl">
            Building is the easy part.
          </h2>
          <p className="fade-up mt-6 max-w-2xl text-lg leading-relaxed text-white/50">
            AI tools let anyone ship a product in a weekend. The bottleneck
            moved. It&rsquo;s not code anymore — it&rsquo;s taste, distribution,
            and judgment. Knowing what&rsquo;s worth making. Getting it in front
            of people. Listening to what they tell you.
          </p>
          <p className="fade-up mt-4 text-lg text-white/70">
            Nobody&rsquo;s teaching that well. We&rsquo;re trying to.
          </p>
        </div>
      </section>

      {/* ═══ HOW IT WORKS ═══ */}
      <section className="border-t border-white/[0.06] py-20 md:py-28">
        <div className="mx-auto max-w-5xl px-6">
          <p className="fade-up text-sm uppercase tracking-wider text-white/30">
            How it works
          </p>
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                num: "01",
                title: "Curriculum",
                desc: "10 weeks of frameworks, readings, and assignments. Online. Public. Take what you want.",
                link: { label: "Read it →", href: "/curriculum" },
              },
              {
                num: "02",
                title: "Workshops",
                desc: "Live sessions led by people who've done the thing. Open to anyone. Recorded.",
                link: { label: "Become a mentor →", href: "/mentor" },
              },
              {
                num: "03",
                title: "Cohort",
                desc: "10 weeks. Small pods. Weekly accountability. Ends with Demo Day. This is the commitment layer.",
                link: { label: "Apply →", href: "/apply" },
              },
            ].map((card) => (
              <div
                key={card.num}
                className="fade-up rounded-xl border border-white/[0.08] bg-white/[0.02] p-8 transition-all duration-300 hover:border-white/[0.15]"
              >
                <p className="font-mono text-sm text-[#3B82F6]">{card.num}</p>
                <h3 className="mt-3 text-xl font-semibold text-white">
                  {card.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-white/50">
                  {card.desc}
                </p>
                <Link
                  href={card.link.href}
                  className="mt-4 inline-block text-sm text-[#3B82F6]"
                >
                  {card.link.label}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ TWO TRACKS ═══ */}
      <section className="border-t border-white/[0.06] py-20 md:py-28">
        <div className="mx-auto max-w-5xl px-6">
          <p className="fade-up text-sm uppercase tracking-wider text-white/30">
            Two tracks
          </p>
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="fade-up rounded-xl border border-white/[0.08] border-l-2 border-l-[#3B82F6] bg-white/[0.02] p-8 transition-all duration-300 hover:border-white/[0.15] hover:border-l-[#3B82F6]">
              <h3 className="text-2xl font-semibold text-white">Builder</h3>
              <p className="mt-3 text-white/50">
                You&rsquo;re making something. An app, a tool, a company.
              </p>
              <p className="mt-4 text-sm font-medium text-[#3B82F6]">
                Goal: 100 real users by Week 10.
              </p>
              <p className="mt-1 text-sm text-white/40">Ends at Demo Day.</p>
            </div>
            <div className="fade-up rounded-xl border border-white/[0.08] border-l-2 border-l-[#3B82F6] bg-white/[0.02] p-8 transition-all duration-300 hover:border-white/[0.15] hover:border-l-[#3B82F6]">
              <h3 className="text-2xl font-semibold text-white">Operator</h3>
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
            </div>
          </div>
        </div>
      </section>

      {/* ═══ TIMELINE ═══ */}
      <section className="border-t border-white/[0.06] py-20 md:py-28">
        <div className="mx-auto max-w-5xl px-6">
          <p className="fade-up text-sm uppercase tracking-wider text-white/30">
            Cohort 1 · Spring 2026
          </p>

          {/* Desktop horizontal */}
          <div className="fade-up mt-16 hidden md:block">
            <div className="relative">
              <div className="absolute left-0 right-0 top-[3px] h-px bg-white/[0.08]" />
              <div className="flex justify-between">
                {timeline.map((t) => (
                  <div
                    key={t.date + t.label}
                    className="relative flex flex-col items-center"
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
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Mobile vertical */}
          <div className="fade-up mt-16 md:hidden">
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
        </div>
      </section>

      {/* ═══ MENTORS ═══ */}
      <section className="border-t border-white/[0.06] py-20 md:py-28">
        <div className="mx-auto max-w-5xl px-6">
          <h2 className="fade-up text-3xl font-semibold text-white md:text-4xl">
            Know something worth teaching?
          </h2>
          <p className="fade-up mt-4 max-w-xl text-lg text-white/50">
            Mentors lead workshops on what they&rsquo;re good at. One session or
            ongoing. You pick the topic, you pick the day.
          </p>
          <div className="fade-up mt-8">
            <Link
              href="/mentor"
              className="inline-block rounded-full border border-white/[0.15] px-8 py-3.5 text-sm text-white/80 transition-all hover:border-white/[0.3]"
            >
              Become a Mentor
            </Link>
          </div>
        </div>
      </section>

      {/* ═══ OPEN SOURCE ═══ */}
      <section className="border-t border-white/[0.06] py-20 md:py-28">
        <div className="mx-auto max-w-5xl px-6">
          <h2 className="fade-up text-3xl font-semibold text-white md:text-4xl">
            Everything here is open source.
          </h2>
          <p className="fade-up mt-4 max-w-xl text-lg text-white/50">
            The curriculum, the structure, the playbooks. Fork it. Run your own
            version in your city.
          </p>
          <a
            href="https://github.com/buffalo-projects"
            className="fade-up mt-6 inline-block text-sm text-[#3B82F6]"
          >
            GitHub →
          </a>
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
            <a
              href="https://github.com/buffalo-projects"
              className="transition-colors hover:text-white/60"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
