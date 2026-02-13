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
      // Subtle fade-ins
      gsap.utils.toArray<HTMLElement>(".reveal").forEach((el, i) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 1.2,
            delay: i * 0.05,
            ease: "power2.out",
            scrollTrigger: {
              trigger: el,
              start: "top 92%",
              toggleActions: "play none none none",
            },
          },
        );
      });

      // Hero stagger
      const heroEls = mainRef.current?.querySelectorAll(".hero-stagger");
      if (heroEls?.length) {
        gsap.fromTo(
          heroEls,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 1,
            stagger: 0.15,
            ease: "power3.out",
            delay: 0.2,
          },
        );
      }

      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    }, mainRef);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={mainRef}
      className="bg-black text-white selection:bg-[#3B82F6]/30"
    >
      {/* Hero */}
      <section className="flex min-h-screen flex-col justify-center px-6 md:px-16 lg:px-24">
        <div className="max-w-3xl">
          <p className="hero-stagger text-sm tracking-widest text-white/40 uppercase opacity-0">
            Buffalo, NY · Spring 2026
          </p>
          <h1 className="hero-stagger mt-8 text-[clamp(3rem,8vw,7rem)] font-semibold leading-[1.05] tracking-tight opacity-0">
            Learn to distribute.
          </h1>
          <p className="hero-stagger mt-6 max-w-xl text-lg leading-relaxed text-white/50 opacity-0">
            A free 10-week program for builders who&apos;ve shipped something
            but can&apos;t get it in front of people.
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

      {/* The gap */}
      <section className="px-6 py-40 md:px-16 lg:px-24">
        <div className="mx-auto max-w-2xl">
          <p className="reveal text-[clamp(1.5rem,3.5vw,2.5rem)] font-medium leading-snug text-white/50">
            AI made building easy.{" "}
            <span className="text-white">
              Getting users is the new hard problem.
            </span>
          </p>
        </div>
      </section>

      {/* What you do */}
      <section className="border-t border-white/[0.06] px-6 py-40 md:px-16 lg:px-24">
        <div className="mx-auto grid max-w-5xl gap-20 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="reveal text-sm tracking-widest text-white/30 uppercase">
              The program
            </p>
            <h2 className="reveal mt-4 text-4xl font-semibold leading-tight sm:text-5xl">
              Build in 2 weeks.
              <br />
              <span className="text-white/30">Distribute for 8.</span>
            </h2>
          </div>
          <div className="reveal space-y-12 pt-2">
            {[
              {
                week: "1–2",
                title: "Talk to people",
                desc: "15 conversations with real humans who have the problem.",
              },
              {
                week: "2–3",
                title: "Ship it",
                desc: "AI handles the code. You handle taste and speed.",
              },
              {
                week: "4",
                title: "First users",
                desc: "Not signups. People who open it, use it, come back.",
              },
              {
                week: "5–8",
                title: "Distribution",
                desc: "Pick a lane — virality, content, or outreach. Execute relentlessly.",
              },
              {
                week: "9–10",
                title: "Demo Day",
                desc: "5 minutes on stage. Investors, scouts, and press in the room.",
              },
            ].map((item) => (
              <div key={item.week} className="flex gap-6">
                <span className="mt-1 shrink-0 font-mono text-xs text-white/20">
                  W{item.week}
                </span>
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-1 text-sm text-white/40">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <section className="border-t border-white/[0.06] px-6 py-40 md:px-16 lg:px-24">
        <div className="mx-auto grid max-w-5xl gap-px sm:grid-cols-2">
          <div className="reveal border border-white/[0.06] p-10 sm:p-14">
            <p className="text-sm text-white/30">Pre-Builder</p>
            <p className="mt-4 text-lg font-medium">
              You want to build something but haven&apos;t started.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-white/40">
              Leave with a shipped product, real users, and distribution skills.
            </p>
          </div>
          <div className="reveal border border-white/[0.06] p-10 sm:p-14">
            <p className="text-sm text-white/30">Active Founder</p>
            <p className="mt-4 text-lg font-medium">
              You&apos;ve built it. Now you need people to use it.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-white/40">
              Leave with a tested GTM strategy, traction data, and Demo Day
              exposure.
            </p>
          </div>
        </div>
      </section>

      {/* Open source note */}
      <section className="px-6 py-32 md:px-16 lg:px-24">
        <p className="reveal mx-auto max-w-xl text-center text-sm leading-relaxed text-white/25">
          The platform, syllabus, and playbook are open source.
          <br />
          Buffalo is the first city. Fork it for yours.
        </p>
      </section>

      {/* Final CTA */}
      <section className="px-6 pb-40 pt-20 md:px-16 lg:px-24">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="reveal text-[clamp(2.5rem,6vw,5rem)] font-semibold leading-[1.1] tracking-tight">
            Stop planning.
            <br />
            Start building.
          </h2>
          <div className="reveal mt-10">
            <Link
              href="/apply"
              className="rounded-full bg-white px-8 py-3.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
            >
              Apply by March 15
            </Link>
          </div>
          <p className="reveal mt-8 text-xs text-white/20">
            Free · 20 builders · March 22 – June 2026
          </p>
        </div>
      </section>

      {/* Footer */}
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
