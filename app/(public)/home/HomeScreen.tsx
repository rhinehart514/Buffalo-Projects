"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { useEffect, useRef } from "react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

/* ═══════════════════════════════════════════════════════════════════════
   BUFFALO PROJECTS — Landing Page
   Buildspace energy × Apple craft. Story-driven. Every scroll is a beat.
   ═══════════════════════════════════════════════════════════════════════ */
export function HomeScreen() {
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mainRef.current) { return; }
    const ctx = gsap.context(() => {
      // Fade-up reveals
      gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 50 },
          {
            opacity: 1,
            y: 0,
            duration: 1,
            ease: "power3.out",
            scrollTrigger: {
              trigger: el,
              start: "top 90%",
              toggleActions: "play none none none",
            },
          },
        );
      });

      // Parallax on big text
      gsap.utils.toArray<HTMLElement>(".parallax-text").forEach((el) => {
        gsap.to(el, {
          y: -40,
          scrollTrigger: {
            trigger: el,
            start: "top bottom",
            end: "bottom top",
            scrub: 1,
          },
        });
      });

      // Counter animations
      gsap.utils.toArray<HTMLElement>(".count-up").forEach((el) => {
        const target = parseInt(el.dataset["target"] || "0", 10);
        gsap.fromTo(
          el,
          { innerText: "0" },
          {
            innerText: target,
            duration: 2,
            ease: "power2.out",
            snap: { innerText: 1 },
            scrollTrigger: {
              trigger: el,
              start: "top 85%",
              toggleActions: "play none none none",
            },
          },
        );
      });

      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    }, mainRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={mainRef} className="bg-black text-white selection:bg-[#3B82F6]/30">

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          HERO — Full viewport. One idea. No noise.
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="relative flex min-h-screen flex-col justify-center px-6 md:px-16 lg:px-24">
        <div className="max-w-4xl">
          <p className="font-mono text-sm tracking-widest text-[#3B82F6] uppercase">
            Spring 2026 · Buffalo, NY · Free
          </p>
          <h1 className="mt-8 text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl lg:text-8xl">
            Everyone can
            <br />
            build now.
          </h1>
          <p className="mt-6 text-3xl font-bold leading-tight text-white/30 sm:text-5xl lg:text-6xl">
            Nobody knows how
            <br />
            to distribute.
          </p>
          <p className="mt-12 max-w-lg text-lg leading-relaxed text-white/50">
            AI closed the build gap. The new scarce skill is getting
            your thing in front of people who care. We teach that.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-6">
            <Link
              href="/apply"
              className="group inline-flex items-center gap-3 rounded-full bg-[#3B82F6] px-8 py-4 text-base font-semibold text-white transition-all hover:bg-[#2563EB] hover:gap-4"
            >
              Apply now
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </Link>
            <span className="text-sm text-white/20">
              20 spots · Applications close March 15
            </span>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2">
          <div className="flex flex-col items-center gap-2">
            <span className="text-[10px] uppercase tracking-[0.3em] text-white/15">
              scroll
            </span>
            <div className="h-8 w-px bg-gradient-to-b from-white/20 to-transparent" />
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          THE STORY — Three beats. Each one a full breath.
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}

      {/* Beat 1: The problem */}
      <section className="px-6 py-32 md:px-16 lg:px-24">
        <div className="mx-auto max-w-3xl">
          <p className="reveal text-2xl leading-relaxed text-white/60 sm:text-3xl sm:leading-relaxed">
            The job market broke its promise.
            Entry-level tech roles are down <span className="text-white font-semibold">67%</span>.
            Colleges are banning AI instead of teaching it.
            Graduates have never been less prepared.
          </p>
          <p className="reveal mt-12 text-2xl leading-relaxed text-white/60 sm:text-3xl sm:leading-relaxed">
            Meanwhile, a non-technical founder with Claude can ship a
            product in a weekend. The barrier to building is{" "}
            <span className="text-white font-semibold">gone</span>.
          </p>
        </div>
      </section>

      {/* Beat 2: The insight */}
      <section className="px-6 py-32 md:px-16 lg:px-24">
        <div className="mx-auto max-w-4xl">
          <h2 className="reveal parallax-text text-4xl font-bold leading-tight sm:text-6xl lg:text-7xl">
            So if everyone
            <br />
            can build —
            <br />
            <span className="text-white/20">what&apos;s the new</span>
            <br />
            <span className="text-white/20">hard thing?</span>
          </h2>
        </div>
      </section>

      {/* Beat 3: The answer */}
      <section className="px-6 py-32 md:px-16 lg:px-24">
        <div className="mx-auto max-w-4xl">
          <h2 className="reveal text-4xl font-bold leading-tight text-[#3B82F6] sm:text-6xl lg:text-7xl">
            Distribution.
          </h2>
          <p className="reveal mt-10 max-w-2xl text-xl leading-relaxed text-white/50 sm:text-2xl sm:leading-relaxed">
            Getting the thing you built in front of people who
            actually want it. Not &ldquo;marketing.&rdquo; Not
            &ldquo;growth hacking.&rdquo; The real, manual,
            unglamorous work of finding your first 100 users.
          </p>
          <p className="reveal mt-8 max-w-2xl text-xl leading-relaxed text-white/50 sm:text-2xl sm:leading-relaxed">
            Nobody teaches this. Not school. Not YC videos. Not Twitter threads.
            You learn it by doing it, with people who are doing it alongside you.
          </p>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          THE PROGRAM — 10 weeks, told as a journey
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="border-t border-white/5 px-6 py-32 md:px-16 lg:px-24">
        <div className="mx-auto max-w-4xl">
          <p className="reveal font-mono text-xs uppercase tracking-[0.3em] text-[#3B82F6]">
            10 weeks
          </p>
          <h2 className="reveal mt-6 text-4xl font-bold sm:text-5xl">
            Build fast. Then do the hard part.
          </h2>
          <p className="reveal mt-6 max-w-2xl text-lg text-white/40">
            Most programs spend 10 weeks on building. We compress that into 2.
            The remaining 8? Distribution, users, traction, and a real stage.
          </p>

          {/* Timeline */}
          <div className="mt-20 space-y-0">
            {[
              {
                time: "Weeks 1–2",
                title: "Problem & Audience",
                body: "Talk to 15 real humans. Not friends. People who have the problem you think you're solving. If you can't find 15, the problem isn't real.",
                accent: false,
              },
              {
                time: "Weeks 2–3",
                title: "Build",
                body: "Ship something. AI handles the heavy lifting, you handle the taste. Two weeks. If you need more than that with AI, you're overcomplicating it.",
                accent: false,
              },
              {
                time: "Week 4",
                title: "First Users",
                body: "Get 5–10 real people using your thing. Not signups. Not waitlist emails. People who open it, use it, and come back.",
                accent: false,
              },
              {
                time: "Week 5",
                title: "Find Your Lane",
                body: "Virality, content, or outreach. Pick one. Write 50 specific targets. This is where most people quit. You won't.",
                accent: true,
              },
              {
                time: "Weeks 6–7",
                title: "Distribute",
                body: "Execute the plan. 50 personalized messages. 3 pieces of content. Real numbers. Real rejection. Real learning. This is the curriculum.",
                accent: true,
              },
              {
                time: "Week 8",
                title: "Launch",
                body: "Coordinated launch on one platform. Product Hunt, Reddit, campus — pick your battlefield and go all in.",
                accent: true,
              },
              {
                time: "Weeks 9–10",
                title: "Demo Day",
                body: "5 minutes on a real stage. Investors, 43North scouts, press in the room. Real stakes. Real outcomes.",
                accent: false,
              },
            ].map((item, i) => (
              <div
                key={i}
                className={`reveal flex border-l-2 ${
                  item.accent ? "border-[#3B82F6]" : "border-white/10"
                } py-8 pl-8 md:pl-12`}
              >
                <div className="min-w-0">
                  <span className={`font-mono text-xs uppercase tracking-widest ${
                    item.accent ? "text-[#3B82F6]" : "text-white/25"
                  }`}>
                    {item.time}
                  </span>
                  <h3 className="mt-2 text-xl font-semibold text-white sm:text-2xl">
                    {item.title}
                  </h3>
                  <p className="mt-3 max-w-xl text-base leading-relaxed text-white/40">
                    {item.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          TWO TRACKS — Who this is for
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="border-t border-white/5 px-6 py-32 md:px-16 lg:px-24">
        <div className="mx-auto max-w-4xl">
          <p className="reveal font-mono text-xs uppercase tracking-[0.3em] text-[#3B82F6]">
            Two tracks
          </p>
          <h2 className="reveal mt-6 text-4xl font-bold sm:text-5xl">
            This is for builders.
          </h2>

          <div className="reveal mt-16 grid gap-px bg-white/5 sm:grid-cols-2">
            {/* Pre-Builder */}
            <div className="bg-black p-8 sm:p-12">
              <span className="font-mono text-6xl font-bold text-white/[0.04]">01</span>
              <h3 className="mt-4 text-2xl font-bold">Pre-Builder</h3>
              <p className="mt-4 text-white/40 leading-relaxed">
                You want to build something but haven&apos;t started. Maybe you
                have an idea, maybe you don&apos;t. You&apos;re a student, early
                career, or career-switching.
              </p>
              <p className="mt-6 text-sm text-white/60">
                You leave with a <span className="text-white">shipped product</span>,{" "}
                <span className="text-white">real users</span>, and{" "}
                <span className="text-white">distribution skills</span> that make
                every other resume irrelevant.
              </p>
            </div>
            {/* Active Founder */}
            <div className="bg-black p-8 sm:p-12">
              <span className="font-mono text-6xl font-bold text-white/[0.04]">02</span>
              <h3 className="mt-4 text-2xl font-bold">Active Founder</h3>
              <p className="mt-4 text-white/40 leading-relaxed">
                You&apos;re already building. You have a product, maybe users.
                You don&apos;t need &ldquo;validate your idea&rdquo; — you need
                distribution help and a stage.
              </p>
              <p className="mt-6 text-sm text-white/60">
                You leave with a <span className="text-white">tested GTM strategy</span>,{" "}
                <span className="text-white">real traction data</span>, and{" "}
                <span className="text-white">Demo Day exposure</span> to investors
                and the Buffalo ecosystem.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          DEMO DAY — The payoff
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="border-t border-white/5 px-6 py-32 md:px-16 lg:px-24">
        <div className="mx-auto max-w-4xl">
          <div className="reveal">
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#3B82F6]">
              Demo Day
            </p>
            <h2 className="mt-6 text-4xl font-bold sm:text-5xl">
              Not a graduation.
              <br />
              <span className="text-white/30">A marketplace.</span>
            </h2>
            <p className="mt-8 max-w-2xl text-lg text-white/40 leading-relaxed">
              5 minutes. Real stage. Every builder presents to a room of
              people who can change what happens next.
            </p>
          </div>

          <div className="reveal mt-12 flex flex-wrap gap-3">
            {[
              "43North scouts",
              "Buffalo Angels",
              "Panasci judges",
              "Local founders",
              "UB faculty",
              "Employers",
              "Press",
            ].map((who) => (
              <span
                key={who}
                className="border border-white/10 px-4 py-2 text-sm text-white/30"
              >
                {who}
              </span>
            ))}
          </div>

          <p className="reveal mt-12 text-lg text-white/50">
            Early June 2026. Buffalo, NY. Real outcomes — not certificates.
          </p>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          OPEN SOURCE — The meta play
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="border-t border-white/5 px-6 py-32 md:px-16 lg:px-24">
        <div className="reveal mx-auto max-w-3xl text-center">
          <p className="text-lg text-white/30 leading-relaxed sm:text-xl">
            The platform, syllabus, and playbook are{" "}
            <span className="text-white">open source</span>. Buffalo is the
            first instance, not the only one. Fork it for your city.
          </p>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FINAL CTA — The close
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="px-6 py-40 md:px-16 lg:px-24">
        <div className="mx-auto max-w-4xl">
          <h2 className="reveal text-5xl font-bold leading-tight sm:text-7xl">
            Stop planning.
            <br />
            <span className="text-[#3B82F6]">Start building.</span>
          </h2>
          <p className="reveal mt-8 max-w-lg text-lg text-white/40">
            10 weeks. Free. Ship something real.
            Get it in front of people. Present at Demo Day.
          </p>
          <div className="reveal mt-10">
            <Link
              href="/apply"
              className="group inline-flex items-center gap-3 rounded-full bg-[#3B82F6] px-8 py-4 text-base font-semibold text-white transition-all hover:bg-[#2563EB] hover:gap-4"
            >
              Apply by March 15
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </Link>
          </div>
          <p className="reveal mt-16 font-mono text-xs text-white/15 uppercase tracking-widest">
            Cohort 1 · 20 builders · March 22 – June 2026
          </p>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FOOTER
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <footer className="border-t border-white/5 px-6 py-8 md:px-16 lg:px-24">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <span className="font-mono text-xs text-white/15">
            BUFFALO PROJECTS © 2026
          </span>
          <span className="text-xs text-white/15">
            Buffalo, NY
          </span>
        </div>
      </footer>
    </div>
  );
}
