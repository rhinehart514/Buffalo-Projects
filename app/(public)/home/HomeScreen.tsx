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
            delay: 0.2,
          },
        );
      }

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
      <section className="flex min-h-screen flex-col justify-center px-6 md:px-16 lg:px-24">
        <div className="max-w-4xl">
          <p className="hero-stagger text-sm tracking-widest text-white/40 uppercase opacity-0">
            Buffalo, NY · Spring 2026 · Free
          </p>
          <h1 className="hero-stagger mt-8 text-[clamp(3rem,8vw,7rem)] font-semibold leading-[1.05] tracking-tight opacity-0">
            Everyone can build now.
            <br />
            <span className="text-white/30">Nobody knows how to distribute.</span>
          </h1>
          <p className="hero-stagger mt-8 max-w-xl text-lg leading-relaxed text-white/50 opacity-0">
            A free 10-week program that compresses building into 2 weeks — then
            spends the rest teaching you the hard part: getting your thing in
            front of people who care.
          </p>
          <div className="hero-stagger mt-12 flex items-center gap-8 opacity-0">
            <Link
              href="/apply"
              className="rounded-full bg-white px-8 py-3.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
            >
              Apply now
            </Link>
            <span className="text-sm text-white/25">
              20 spots · Closes March 15
            </span>
          </div>
        </div>
      </section>

      {/* ── Numbers ── */}
      <section className="border-t border-white/[0.06] px-6 py-24 md:px-16 lg:px-24">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-8 sm:grid-cols-4">
          {[
            { value: 10, label: "Weeks" },
            { value: 20, label: "Builders" },
            { value: 4, label: "Pods" },
            { value: 0, label: "Cost", display: "Free" },
          ].map((stat) => (
            <div key={stat.label} className="reveal text-center">
              {stat.display ? (
                <p className="text-4xl font-semibold sm:text-5xl">
                  {stat.display}
                </p>
              ) : (
                <p
                  className="count-up text-4xl font-semibold sm:text-5xl"
                  data-target={stat.value}
                >
                  0
                </p>
              )}
              <p className="mt-2 text-sm text-white/30">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── The insight ── */}
      <section className="px-6 py-32 md:px-16 lg:px-24">
        <div className="mx-auto max-w-3xl">
          <p className="reveal text-[clamp(1.5rem,3.5vw,2.25rem)] font-medium leading-snug text-white/50">
            The job market broke its promise. AI replaced the need for a dev
            team. A solo founder can ship in a weekend.{" "}
            <span className="text-white">
              The new scarce skill is distribution — and nobody teaches it.
            </span>
          </p>
        </div>
      </section>

      {/* ── The program ── */}
      <section className="border-t border-white/[0.06] px-6 py-32 md:px-16 lg:px-24">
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
                  className={`reveal flex border-l-2 ${
                    item.accent ? "border-[#3B82F6]" : "border-white/[0.08]"
                  } py-6 pl-8`}
                >
                  <div>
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
      <section className="border-t border-white/[0.06] px-6 py-32 md:px-16 lg:px-24">
        <div className="mx-auto max-w-5xl">
          <p className="reveal text-sm tracking-widest text-white/30 uppercase">
            Two tracks
          </p>
          <h2 className="reveal mt-4 text-4xl font-semibold sm:text-5xl">
            This is for builders.
          </h2>

          <div className="mt-16 grid gap-6 sm:grid-cols-2">
            <div className="reveal rounded-2xl border border-white/[0.08] p-10">
              <p className="text-xs tracking-widest text-white/25 uppercase">
                01
              </p>
              <h3 className="mt-4 text-2xl font-semibold">Pre-Builder</h3>
              <p className="mt-4 leading-relaxed text-white/40">
                You want to build something but haven&apos;t started. Maybe an
                idea, maybe not. Student, early career, or switching paths.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {["Shipped product", "Real users", "Distribution skills"].map(
                  (tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-white/[0.08] px-3 py-1 text-xs text-white/50"
                    >
                      {tag}
                    </span>
                  ),
                )}
              </div>
            </div>
            <div className="reveal rounded-2xl border border-white/[0.08] p-10">
              <p className="text-xs tracking-widest text-white/25 uppercase">
                02
              </p>
              <h3 className="mt-4 text-2xl font-semibold">Active Founder</h3>
              <p className="mt-4 leading-relaxed text-white/40">
                You&apos;ve built it. You have users, maybe revenue. You
                don&apos;t need &ldquo;validate your idea&rdquo; — you need
                distribution help and a stage.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {["GTM strategy", "Traction data", "Demo Day exposure"].map(
                  (tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-white/[0.08] px-3 py-1 text-xs text-white/50"
                    >
                      {tag}
                    </span>
                  ),
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Demo Day ── */}
      <section className="border-t border-white/[0.06] px-6 py-32 md:px-16 lg:px-24">
        <div className="mx-auto max-w-5xl">
          <div className="reveal">
            <p className="text-sm tracking-widest text-white/30 uppercase">
              Demo Day
            </p>
            <h2 className="mt-4 text-4xl font-semibold sm:text-5xl">
              Not a graduation.{" "}
              <span className="text-white/30">A marketplace.</span>
            </h2>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/40">
              Every builder gets 5 minutes on a real stage in front of people who
              can change what happens next.
            </p>
          </div>
          <div className="reveal mt-10 flex flex-wrap gap-3">
            {[
              "43North scouts",
              "Buffalo Angels",
              "Panasci judges",
              "Local founders",
              "UB faculty",
              "Press",
            ].map((who) => (
              <span
                key={who}
                className="rounded-full border border-white/[0.08] px-4 py-2 text-sm text-white/40"
              >
                {who}
              </span>
            ))}
          </div>
          <p className="reveal mt-8 text-sm text-white/25">
            Early June 2026 · Buffalo, NY
          </p>
        </div>
      </section>

      {/* ── Open source ── */}
      <section className="border-t border-white/[0.06] px-6 py-24 md:px-16 lg:px-24">
        <div className="reveal mx-auto max-w-2xl text-center">
          <p className="text-lg leading-relaxed text-white/30">
            The platform, syllabus, and playbook are{" "}
            <span className="text-white/60">open source</span>. Buffalo is the
            first city. Fork it for yours.
          </p>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="px-6 pb-40 pt-24 md:px-16 lg:px-24">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="reveal text-[clamp(2.5rem,6vw,5rem)] font-semibold leading-[1.1] tracking-tight">
            Stop planning.
            <br />
            <span className="text-[#3B82F6]">Start building.</span>
          </h2>
          <p className="reveal mt-6 text-base text-white/40">
            10 weeks. Free. Ship something real. Get it in front of people.
            Present at Demo Day.
          </p>
          <div className="reveal mt-10">
            <Link
              href="/apply"
              className="rounded-full bg-white px-8 py-3.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
            >
              Apply by March 15
            </Link>
          </div>
          <p className="reveal mt-10 text-xs text-white/20">
            Cohort 1 · 20 builders · March 22 – June 2026
          </p>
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
