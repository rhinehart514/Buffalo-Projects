"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { useEffect, useRef } from "react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export function HomeScreen() {
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mainRef.current) {
      return;
    }
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 1,
            ease: "power2.out",
            scrollTrigger: {
              trigger: el,
              start: "top 90%",
              toggleActions: "play none none none",
            },
          },
        );
      });

      const heroEls = mainRef.current?.querySelectorAll(".hero-stagger");
      if (heroEls?.length) {
        gsap.fromTo(
          heroEls,
          { opacity: 0, y: 20 },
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

      // Animate the hero glow
      const heroGlow = mainRef.current?.querySelector(".hero-glow");
      if (heroGlow) {
        gsap.fromTo(
          heroGlow,
          { opacity: 0, scale: 0.8 },
          { opacity: 1, scale: 1, duration: 2, ease: "power2.out", delay: 0.1 },
        );
      }

      // Slow float on gradient orbs
      gsap.utils.toArray<HTMLElement>(".float-orb").forEach((el, i) => {
        gsap.to(el, {
          y: i % 2 === 0 ? -20 : 20,
          x: i % 2 === 0 ? 10 : -10,
          duration: 6 + i * 2,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });
      });

      // Count-up numbers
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

      // Parallax on glow elements
      gsap.utils.toArray<HTMLElement>(".parallax-glow").forEach((el) => {
        gsap.to(el, {
          y: -60,
          scrollTrigger: {
            trigger: el,
            start: "top bottom",
            end: "bottom top",
            scrub: 1.5,
          },
        });
      });

      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    }, mainRef);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={mainRef}
      className="bg-black text-white selection:bg-[#3B82F6]/30"
    >
      {/* ── Hero ── */}
      <section className="relative flex min-h-screen flex-col justify-center overflow-hidden px-6 md:px-16 lg:px-24">
        {/* Gradient aurora behind hero */}
        <div className="hero-glow pointer-events-none absolute inset-0 opacity-0">
          <div className="absolute -right-1/4 -top-1/4 h-[800px] w-[800px] rounded-full bg-[#3B82F6]/20 blur-[160px]" />
          <div className="absolute -left-1/4 top-1/3 h-[600px] w-[600px] rounded-full bg-[#6366F1]/15 blur-[140px]" />
          <div className="absolute bottom-0 right-1/3 h-[400px] w-[400px] rounded-full bg-[#3B82F6]/10 blur-[120px]" />
        </div>

        <div className="relative max-w-4xl">
          <p className="hero-stagger text-sm tracking-widest text-white/40 uppercase opacity-0">
            Buffalo, NY · Spring 2026 · Free
          </p>
          <h1 className="hero-stagger mt-8 text-[clamp(3rem,8vw,7rem)] font-semibold leading-[1.05] tracking-tight opacity-0">
            Everyone can build now.
            <br />
            <span className="bg-gradient-to-r from-white/30 to-white/15 bg-clip-text text-transparent">
              Nobody knows how to distribute.
            </span>
          </h1>
          <p className="hero-stagger mt-8 max-w-xl text-lg leading-relaxed text-white/50 opacity-0">
            A free 10-week program that compresses building into 2 weeks — then
            spends the rest teaching you the hard part: getting your thing in
            front of people who care.
          </p>
          <div className="hero-stagger mt-12 flex items-center gap-8 opacity-0">
            <Link
              href="/apply"
              className="group relative overflow-hidden rounded-full bg-white px-8 py-3.5 text-sm font-medium text-black transition-all hover:shadow-[0_0_30px_rgba(59,130,246,0.3)]"
            >
              <span className="relative z-10">Apply now</span>
            </Link>
            <span className="text-sm text-white/25">
              20 spots · Closes March 15
            </span>
          </div>
        </div>

        {/* Scroll line */}
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2">
          <div className="h-12 w-px bg-gradient-to-b from-white/20 to-transparent" />
        </div>
      </section>

      {/* ── Numbers ── */}
      <section className="relative border-t border-white/[0.06] px-6 py-28 md:px-16 lg:px-24">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-12 sm:grid-cols-4">
          {[
            { value: 10, label: "Weeks", suffix: "" },
            { value: 20, label: "Builders", suffix: "" },
            { value: 4, label: "Pods", suffix: "" },
            { value: 0, label: "Cost", display: "$0" },
          ].map((stat) => (
            <div key={stat.label} className="reveal text-center">
              {stat.display ? (
                <p className="text-5xl font-semibold sm:text-6xl">
                  {stat.display}
                </p>
              ) : (
                <p
                  className="count-up text-5xl font-semibold sm:text-6xl"
                  data-target={stat.value}
                >
                  0
                </p>
              )}
              <p className="mt-3 text-sm text-white/30">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── The insight — full bleed ── */}
      <section className="relative overflow-hidden px-6 py-40 md:px-16 lg:px-24">
        {/* Background glow */}
        <div className="parallax-glow pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="float-orb h-[500px] w-[500px] rounded-full bg-[#3B82F6]/[0.07] blur-[100px]" />
        </div>
        <div className="relative mx-auto max-w-3xl">
          <p className="reveal text-[clamp(1.5rem,3.5vw,2.5rem)] font-medium leading-[1.4] text-white/50">
            The job market broke its promise. AI replaced the need for a dev
            team. A solo founder can ship in a weekend.
          </p>
          <p className="reveal mt-8 text-[clamp(1.5rem,3.5vw,2.5rem)] font-medium leading-[1.4]">
            <span className="bg-gradient-to-r from-[#3B82F6] to-[#818CF8] bg-clip-text text-transparent">
              The new scarce skill is distribution
            </span>
            <span className="text-white/50"> — and nobody teaches it.</span>
          </p>
        </div>
      </section>

      {/* ── The program ── */}
      <section className="border-t border-white/[0.06] px-6 py-36 md:px-16 lg:px-24">
        <div className="mx-auto max-w-5xl">
          <div className="grid gap-16 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <p className="reveal text-sm tracking-widest text-white/30 uppercase">
                The program
              </p>
              <h2 className="reveal mt-4 text-4xl font-semibold leading-tight sm:text-5xl">
                Build fast.
                <br />
                Then do the
                <br />
                hard part.
              </h2>
              <p className="reveal mt-6 text-base leading-relaxed text-white/40">
                Most programs spend 10 weeks on building. We compress that into
                2. The rest is distribution, users, and traction.
              </p>
            </div>

            <div className="space-y-0">
              {[
                {
                  week: "1–2",
                  title: "Problem & Audience",
                  desc: "Talk to 15 real humans who have the problem. Not friends. If you can't find 15, the problem isn't real.",
                  accent: false,
                },
                {
                  week: "2–3",
                  title: "Build",
                  desc: "Ship something. AI handles the heavy lifting, you handle taste. Two weeks. If you need more, you're overcomplicating it.",
                  accent: false,
                },
                {
                  week: "4",
                  title: "First Users",
                  desc: "Get 5–10 real people using your thing. Not signups. People who open it, use it, and come back.",
                  accent: false,
                },
                {
                  week: "5–8",
                  title: "Distribution",
                  desc: "Virality, content, or outreach — pick one lane. 50 targets. Personalized messages. Real rejection. Real learning.",
                  accent: true,
                },
                {
                  week: "9–10",
                  title: "Demo Day",
                  desc: "5 minutes on a real stage. Investors, 43North scouts, and press in the room. Real stakes.",
                  accent: false,
                },
              ].map((item) => (
                <div
                  key={item.week}
                  className={`reveal relative flex border-l-2 ${
                    item.accent
                      ? "border-[#3B82F6] bg-[#3B82F6]/[0.04]"
                      : "border-white/[0.08]"
                  } py-7 pl-8 pr-4 transition-colors`}
                >
                  {item.accent && (
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#3B82F6]/[0.06] to-transparent" />
                  )}
                  <div className="relative">
                    <span
                      className={`font-mono text-xs uppercase tracking-widest ${
                        item.accent ? "text-[#3B82F6]" : "text-white/20"
                      }`}
                    >
                      W{item.week}
                    </span>
                    <h3 className="mt-1.5 text-lg font-medium">{item.title}</h3>
                    <p className="mt-2 max-w-md text-sm leading-relaxed text-white/40">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Two tracks ── */}
      <section className="border-t border-white/[0.06] px-6 py-36 md:px-16 lg:px-24">
        <div className="mx-auto max-w-5xl">
          <p className="reveal text-sm tracking-widest text-white/30 uppercase">
            Two tracks
          </p>
          <h2 className="reveal mt-4 text-4xl font-semibold sm:text-5xl">
            This is for builders.
          </h2>

          <div className="mt-16 grid gap-6 sm:grid-cols-2">
            {/* Pre-Builder */}
            <div className="reveal group relative overflow-hidden rounded-2xl border border-white/[0.08] p-10 transition-colors hover:border-white/[0.15]">
              <div className="pointer-events-none absolute -right-20 -top-20 h-40 w-40 rounded-full bg-[#3B82F6]/[0.06] blur-[60px] transition-opacity group-hover:opacity-100 opacity-0" />
              <p className="text-xs tracking-widest text-white/25 uppercase">
                01
              </p>
              <h3 className="mt-4 text-2xl font-semibold">Pre-Builder</h3>
              <p className="mt-4 leading-relaxed text-white/40">
                You want to build something but haven&apos;t started. Maybe an
                idea, maybe not. Student, early career, or switching paths.
              </p>
              <div className="mt-8 space-y-3">
                <p className="text-xs tracking-wider text-white/20 uppercase">You leave with</p>
                <div className="flex flex-wrap gap-2">
                  {["Shipped product", "Real users", "Distribution skills"].map(
                    (tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-white/50"
                      >
                        {tag}
                      </span>
                    ),
                  )}
                </div>
              </div>
            </div>
            {/* Active Founder */}
            <div className="reveal group relative overflow-hidden rounded-2xl border border-white/[0.08] p-10 transition-colors hover:border-white/[0.15]">
              <div className="pointer-events-none absolute -right-20 -top-20 h-40 w-40 rounded-full bg-[#6366F1]/[0.06] blur-[60px] transition-opacity group-hover:opacity-100 opacity-0" />
              <p className="text-xs tracking-widest text-white/25 uppercase">
                02
              </p>
              <h3 className="mt-4 text-2xl font-semibold">Active Founder</h3>
              <p className="mt-4 leading-relaxed text-white/40">
                You&apos;ve built it. You have users, maybe revenue. You
                don&apos;t need &ldquo;validate your idea&rdquo; — you need
                distribution help and a stage.
              </p>
              <div className="mt-8 space-y-3">
                <p className="text-xs tracking-wider text-white/20 uppercase">You leave with</p>
                <div className="flex flex-wrap gap-2">
                  {["GTM strategy", "Traction data", "Demo Day exposure"].map(
                    (tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-white/50"
                      >
                        {tag}
                      </span>
                    ),
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Demo Day — visual break ── */}
      <section className="relative overflow-hidden border-t border-white/[0.06] px-6 py-40 md:px-16 lg:px-24">
        {/* Ambient glow */}
        <div className="pointer-events-none absolute -left-40 top-0 h-full w-1/2">
          <div className="float-orb h-[400px] w-[400px] rounded-full bg-[#3B82F6]/[0.05] blur-[120px]" />
        </div>
        <div className="pointer-events-none absolute -right-40 bottom-0 h-full w-1/2">
          <div className="float-orb h-[300px] w-[300px] rounded-full bg-[#6366F1]/[0.05] blur-[100px]" />
        </div>

        <div className="relative mx-auto max-w-5xl">
          <div className="reveal">
            <p className="text-sm tracking-widest text-[#3B82F6]/60 uppercase">
              Demo Day
            </p>
            <h2 className="mt-4 text-5xl font-semibold leading-tight sm:text-6xl">
              Not a graduation.
              <br />
              <span className="bg-gradient-to-r from-white/30 to-white/10 bg-clip-text text-transparent">
                A marketplace.
              </span>
            </h2>
            <p className="mt-8 max-w-2xl text-lg leading-relaxed text-white/40">
              Every builder gets 5 minutes on a real stage. Not a pitch
              competition — a room full of people who can make things happen.
              Investors, scouts, press, and the Buffalo startup ecosystem.
            </p>
          </div>

          <div className="reveal mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { who: "43North", role: "Scouts" },
              { who: "Buffalo Angels", role: "Investors" },
              { who: "Panasci", role: "Judges" },
              { who: "Founders", role: "Mentors" },
              { who: "UB Faculty", role: "Advisors" },
              { who: "Press", role: "Coverage" },
            ].map((item) => (
              <div
                key={item.who}
                className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-4 text-center"
              >
                <p className="text-sm font-medium text-white/60">{item.who}</p>
                <p className="mt-1 text-xs text-white/20">{item.role}</p>
              </div>
            ))}
          </div>

          <p className="reveal mt-12 text-sm text-white/25">
            Early June 2026 · Buffalo, NY · Real outcomes, not certificates.
          </p>
        </div>
      </section>

      {/* ── Open source ── */}
      <section className="border-t border-white/[0.06] px-6 py-28 md:px-16 lg:px-24">
        <div className="reveal mx-auto max-w-2xl text-center">
          <p className="text-sm tracking-widest text-white/20 uppercase">
            Open source
          </p>
          <p className="mt-6 text-xl leading-relaxed text-white/40">
            The platform, syllabus, and playbook are{" "}
            <span className="text-white/70">fully open source</span>. Buffalo is
            the first city. Fork it for yours.
          </p>
          <div className="mt-8">
            <a
              href="https://github.com/rhinehart514/Buffalo-Projects"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm text-white/30 transition-colors hover:text-white/60"
            >
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
              View on GitHub
            </a>
          </div>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="relative overflow-hidden px-6 pb-40 pt-28 md:px-16 lg:px-24">
        {/* Big background glow */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-[600px] w-[600px] rounded-full bg-[#3B82F6]/[0.08] blur-[150px]" />
        </div>

        <div className="relative mx-auto max-w-3xl text-center">
          <h2 className="reveal text-[clamp(2.5rem,6vw,5rem)] font-semibold leading-[1.1] tracking-tight">
            Stop planning.
            <br />
            <span className="bg-gradient-to-r from-[#3B82F6] to-[#818CF8] bg-clip-text text-transparent">
              Start building.
            </span>
          </h2>
          <p className="reveal mt-6 text-lg text-white/40">
            10 weeks. Free. Ship something real. Get it in front of people.
            Present at Demo Day.
          </p>
          <div className="reveal mt-10 flex flex-col items-center gap-4">
            <Link
              href="/apply"
              className="rounded-full bg-white px-10 py-4 text-sm font-medium text-black transition-all hover:shadow-[0_0_40px_rgba(59,130,246,0.3)]"
            >
              Apply by March 15
            </Link>
            <p className="text-xs text-white/20">
              Cohort 1 · 20 builders · March 22 – June 2026
            </p>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-white/[0.06] px-6 py-8 md:px-16 lg:px-24">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <span className="text-xs text-white/20">
            Buffalo Projects © 2026
          </span>
          <span className="text-xs text-white/20">Buffalo, NY</span>
        </div>
      </footer>
    </div>
  );
}
