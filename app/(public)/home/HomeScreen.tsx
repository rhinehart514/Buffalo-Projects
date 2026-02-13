"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { type RefObject, useEffect, useRef } from "react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

function useScrollReveal(
  ref: RefObject<HTMLElement | null>,
  selector = ".reveal",
) {
  useEffect(() => {
    if (!ref.current) { return; }
    const els = ref.current.querySelectorAll(selector);
    els.forEach((el) => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 40 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 85%" },
        },
      );
    });
  }, [ref, selector]);
}

/* ═══════════════════════════════════════════════════════════════════════
   LANDING PAGE — Distribution-centric, all-black + blue accent
   ═══════════════════════════════════════════════════════════════════════ */
export function HomeScreen() {
  const mainRef = useRef<HTMLDivElement>(null);
  useScrollReveal(mainRef);

  return (
    <div ref={mainRef} className="min-h-screen bg-black text-white">
      {/* ── NAV ────────────────────────────────────────────────── */}
      <nav className="fixed top-0 z-50 w-full bg-black/80 backdrop-blur-md border-b border-white/5">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <span className="font-mono text-sm font-bold tracking-tight">
            BUFFALO PROJECTS
          </span>
          <Link
            href="/apply"
            className="rounded bg-[#3B82F6] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2563EB]"
          >
            Apply now
          </Link>
        </div>
      </nav>

      {/* ── HERO ───────────────────────────────────────────────── */}
      <section className="flex min-h-screen flex-col justify-center px-6 pt-20">
        <div className="mx-auto max-w-3xl">
          <div className="reveal">
            <p className="mb-6 font-mono text-sm text-[#3B82F6]">
              Free 10-week accelerator · Buffalo, NY · Spring 2026
            </p>
            <h1 className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl">
              Everyone can build now.
              <br />
              <span className="text-white/40">
                Nobody knows how to distribute.
              </span>
            </h1>
            <p className="mt-8 max-w-xl text-lg text-white/50 leading-relaxed">
              AI collapsed the build gap. A non-developer can ship a product in
              a weekend. The new scarce skill is getting your thing in front of
              people who care.
            </p>
            <p className="mt-4 max-w-xl text-lg text-white/50 leading-relaxed">
              Buffalo Projects teaches distribution. Build fast, then spend the
              real time learning how to get users, customers, and attention.
            </p>
          </div>
          <div className="reveal mt-10 flex items-center gap-6">
            <Link
              href="/apply"
              className="rounded bg-[#3B82F6] px-6 py-3 text-base font-medium text-white transition hover:bg-[#2563EB]"
            >
              Apply by March 15 →
            </Link>
            <span className="text-sm text-white/30">
              Cohort 1 · 20 builders · starts March 22
            </span>
          </div>
        </div>
      </section>

      {/* ── THESIS ─────────────────────────────────────────────── */}
      <section className="px-6 py-32">
        <div className="mx-auto max-w-3xl">
          <div className="reveal">
            <p className="font-mono text-sm text-[#3B82F6] mb-8">
              THE PROBLEM
            </p>
            <p className="text-2xl leading-relaxed text-white/80">
              The job market broke its promise. Entry-level tech roles down 67%.
              Colleges banning AI instead of teaching it. Graduates less
              competitive than ever.
            </p>
            <p className="mt-6 text-2xl leading-relaxed text-white/80">
              <span className="text-white">
                The new credential is proof you can build and distribute.
              </span>{" "}
              Not a degree. Not a GPA. A real thing you shipped to real people.
            </p>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────────── */}
      <section className="px-6 py-32 border-t border-white/5">
        <div className="mx-auto max-w-3xl">
          <div className="reveal">
            <p className="font-mono text-sm text-[#3B82F6] mb-8">
              HOW IT WORKS
            </p>
            <p className="text-xl text-white/50 mb-16">
              10 weeks. Build fast with AI, then spend the real time on the hard
              part — getting it in front of people.
            </p>
          </div>

          <div className="space-y-12">
            {[
              {
                weeks: "Weeks 0–1",
                title: "Problem + Audience",
                desc: "Define what you're solving and who has the problem. Talk to 15+ real humans. Not friends — real stakeholders.",
              },
              {
                weeks: "Weeks 2–3",
                title: "Build",
                desc: "Ship a working thing. AI handles the heavy lifting. You handle the taste. If you can't ship in 2 weeks with AI, you're overcomplicating it.",
              },
              {
                weeks: "Week 4",
                title: "First Users",
                desc: "Get 5–10 real users through direct outreach. Watch them use it. Learn what breaks.",
              },
              {
                weeks: "Week 5",
                title: "Find Your Lane",
                desc: "Virality, content, or outreach? Pick ONE growth channel. Write your distribution plan with 50 specific targets.",
                highlight: true,
              },
              {
                weeks: "Weeks 6–7",
                title: "Distribute",
                desc: "Execute. Send 50 personalized messages. Publish 3 pieces of content. Measure everything. Real numbers, not vibes.",
                highlight: true,
              },
              {
                weeks: "Week 8",
                title: "Launch",
                desc: "Coordinated launch on one platform. Product Hunt, Reddit, Twitter, campus — pick one and go all in.",
                highlight: true,
              },
              {
                weeks: "Weeks 9–10",
                title: "Pitch + Demo Day",
                desc: "5 minutes on a real stage. Investors, 43North scouts, local founders, press — all in the room. Real outcomes, not certificates.",
              },
            ].map((week) => (
              <div
                key={week.weeks}
                className={`reveal flex gap-6 ${week.highlight ? "pl-6 border-l-2 border-[#3B82F6]" : ""}`}
              >
                <div className="w-24 shrink-0">
                  <span className="font-mono text-xs text-white/30">
                    {week.weeks}
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">
                    {week.title}
                  </h3>
                  <p className="mt-2 text-white/40 leading-relaxed">
                    {week.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TWO TRACKS ────────────────────────────────────────── */}
      <section className="px-6 py-32 border-t border-white/5">
        <div className="mx-auto max-w-3xl">
          <div className="reveal">
            <p className="font-mono text-sm text-[#3B82F6] mb-8">FOR WHO</p>
          </div>

          <div className="grid gap-12 sm:grid-cols-2">
            <div className="reveal">
              <h3 className="text-2xl font-bold mb-4">Pre-Builder</h3>
              <p className="text-white/40 leading-relaxed mb-4">
                You want to build something but haven&apos;t started. Maybe you
                have an idea, maybe you don&apos;t. You&apos;re a student, early
                career, or career-switching.
              </p>
              <p className="text-white/60 leading-relaxed">
                You leave with{" "}
                <span className="text-white">
                  a shipped product, real users, and distribution skills
                </span>{" "}
                that destroy every other resume on the pile.
              </p>
            </div>

            <div className="reveal">
              <h3 className="text-2xl font-bold mb-4">Active Founder</h3>
              <p className="text-white/40 leading-relaxed mb-4">
                You&apos;re already building a startup. You have a product, maybe
                users. You don&apos;t need &ldquo;validate your idea&rdquo; — you
                need distribution help and a stage.
              </p>
              <p className="text-white/60 leading-relaxed">
                You leave with{" "}
                <span className="text-white">
                  a tested GTM strategy, real traction data, and Demo Day
                  exposure
                </span>{" "}
                to investors and the Buffalo ecosystem.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── DEMO DAY ──────────────────────────────────────────── */}
      <section className="px-6 py-32 border-t border-white/5">
        <div className="mx-auto max-w-3xl">
          <div className="reveal">
            <p className="font-mono text-sm text-[#3B82F6] mb-8">DEMO DAY</p>
            <h2 className="text-3xl font-bold mb-6">
              Not a graduation. A marketplace.
            </h2>
            <p className="text-xl text-white/50 leading-relaxed mb-8">
              Every builder presents. 5 minutes. Real stage. The room is full of
              people who can change what happens next.
            </p>
          </div>

          <div className="reveal grid grid-cols-2 gap-6 sm:grid-cols-4">
            {[
              "43North scouts",
              "Buffalo Angels",
              "Panasci judges",
              "Local founders",
              "UB faculty",
              "Employers",
              "Press",
              "Community",
            ].map((who) => (
              <div
                key={who}
                className="border border-white/10 rounded px-3 py-2 text-sm text-white/40 text-center"
              >
                {who}
              </div>
            ))}
          </div>

          <div className="reveal mt-10">
            <p className="text-white/50 leading-relaxed">
              Projects get funded. Startups find their first investors.
              Builders get hired. Real outcomes.{" "}
              <span className="text-white">Early June 2026, Buffalo, NY.</span>
            </p>
          </div>
        </div>
      </section>

      {/* ── OPEN SOURCE ───────────────────────────────────────── */}
      <section className="px-6 py-32 border-t border-white/5">
        <div className="mx-auto max-w-3xl">
          <div className="reveal">
            <p className="font-mono text-sm text-[#3B82F6] mb-8">
              OPEN SOURCE
            </p>
            <h2 className="text-3xl font-bold mb-6">Fork it for your city.</h2>
            <p className="text-xl text-white/50 leading-relaxed">
              The platform, syllabus, and playbook are all open source. Buffalo
              is the first instance, not the only one. Run this in Austin,
              Detroit, your campus — anywhere builders need a pipeline.
            </p>
          </div>
        </div>
      </section>

      {/* ── TIMELINE ──────────────────────────────────────────── */}
      <section className="px-6 py-32 border-t border-white/5">
        <div className="mx-auto max-w-3xl">
          <div className="reveal">
            <p className="font-mono text-sm text-[#3B82F6] mb-8">TIMELINE</p>
          </div>
          <div className="reveal space-y-6">
            {[
              { date: "March 1", label: "Applications open" },
              {
                date: "March 15",
                label: "Applications close",
                active: true,
              },
              { date: "March 22", label: "Cohort 1 kicks off" },
              { date: "Early June", label: "Demo Day" },
            ].map((item) => (
              <div
                key={item.date}
                className="flex items-center gap-6"
              >
                <span
                  className={`w-28 shrink-0 font-mono text-sm ${item.active ? "text-[#3B82F6]" : "text-white/30"}`}
                >
                  {item.date}
                </span>
                <span
                  className={`text-lg ${item.active ? "font-semibold text-white" : "text-white/60"}`}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────── */}
      <section className="px-6 py-32 border-t border-white/5">
        <div className="mx-auto max-w-3xl text-center">
          <div className="reveal">
            <h2 className="text-3xl font-bold mb-4">Ready to build?</h2>
            <p className="text-white/40 mb-8">
              Free. 10 weeks. Ship something real. Present at Demo Day.
            </p>
            <Link
              href="/apply"
              className="inline-block rounded bg-[#3B82F6] px-8 py-4 text-lg font-medium text-white transition hover:bg-[#2563EB]"
            >
              Apply now →
            </Link>
          </div>
        </div>
      </section>

      {/* ── FOOTER ────────────────────────────────────────────── */}
      <footer className="border-t border-white/5 px-6 py-8">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <span className="font-mono text-xs text-white/20">
            BUFFALO PROJECTS · 2026
          </span>
          <span className="text-xs text-white/20">
            Buffalo, NY
          </span>
        </div>
      </footer>
    </div>
  );
}
