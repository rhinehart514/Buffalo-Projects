"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { type RefObject, useEffect, useRef } from "react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

/* ═══════════════════════════════════════════════════════════════════════
   SCROLL REVEAL — fade up on scroll
   ═══════════════════════════════════════════════════════════════════════ */
function useScrollReveal(
  ref: RefObject<HTMLElement | null>,
  selector = ".reveal",
) {
  useEffect(() => {
    if (!ref.current) {
      return;
    }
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
          scrollTrigger: {
            trigger: el,
            start: "top 85%",
          },
        },
      );
    });

    return () => {
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, [ref, selector]);
}

/* ═══════════════════════════════════════════════════════════════════════
   HERO
   ═══════════════════════════════════════════════════════════════════════ */
function Hero() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!ref.current) {
      return;
    }
    const tl = gsap.timeline({ delay: 0.2 });
    tl.fromTo(
      ref.current.querySelectorAll(".hero-line"),
      { opacity: 0, y: 60 },
      { opacity: 1, y: 0, stagger: 0.15, duration: 0.8, ease: "power3.out" },
    );
    tl.fromTo(
      ref.current.querySelector(".hero-sub"),
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" },
      "-=0.3",
    );
    tl.fromTo(
      ref.current.querySelector(".hero-cta"),
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" },
      "-=0.2",
    );
  }, []);

  return (
    <section
      ref={ref}
      className="flex min-h-screen items-center bg-black px-6 md:px-16 lg:px-24"
    >
      <div className="max-w-5xl">
        <h1 className="text-5xl font-bold tracking-tight text-white md:text-7xl lg:text-[5.5rem] lg:leading-[1.05]">
          <span className="hero-line block">everyone can build now.</span>
          <span className="hero-line block text-[#3B82F6]">
            nobody knows how to distribute.
          </span>
        </h1>

        <p className="hero-sub mt-10 max-w-xl text-lg leading-relaxed text-white/40 opacity-0 md:text-xl">
          AI solved the build problem. you can ship a product in a weekend. but
          getting it in front of people? that&rsquo;s the skill nobody teaches.
          <br />
          <span className="text-white/60">we teach that.</span>
        </p>

        <div className="hero-cta mt-14 opacity-0">
          <Link
            href="/apply"
            className="inline-block border border-[#3B82F6] bg-[#3B82F6] px-10 py-4 text-sm font-medium uppercase tracking-[0.2em] text-white transition-colors hover:bg-[#2563EB]"
          >
            Apply for Spring 2026
          </Link>
          <p className="mt-4 text-sm text-white/20">
            free · 10 weeks · buffalo, ny
          </p>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   WHAT IS THIS
   ═══════════════════════════════════════════════════════════════════════ */
function WhatIsThis() {
  const ref = useRef<HTMLElement>(null);
  useScrollReveal(ref);

  return (
    <section
      ref={ref}
      className="bg-black px-6 py-32 md:px-16 md:py-48 lg:px-24"
    >
      <div className="max-w-3xl">
        <p className="reveal text-sm uppercase tracking-[0.2em] text-[#3B82F6]/60">
          what is this
        </p>
        <h2 className="reveal mt-6 text-4xl font-bold leading-[1.15] text-white md:text-5xl">
          a free 10-week accelerator in buffalo, ny.
        </h2>
        <p className="reveal mt-8 text-lg leading-relaxed text-white/40 md:text-xl">
          two tracks. one goal: you ship something real and learn how to get it
          in front of people. pods of builders hold you accountable.
          mentors who&rsquo;ve done it guide you. demo day puts you on stage.
        </p>
        <p className="reveal mt-6 text-lg text-white/40">
          no tuition. no equity. no catch.
        </p>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   THE PROGRAM
   ═══════════════════════════════════════════════════════════════════════ */
const phases = [
  {
    label: "weeks 0–1",
    title: "problem",
    desc: "find a real problem. talk to real people. kill bad ideas fast.",
  },
  {
    label: "weeks 2–3",
    title: "build",
    desc: "ship a working v1. use AI to move at 10x speed. ugly is fine. working is mandatory.",
  },
  {
    label: "weeks 4–8",
    title: "distribute",
    desc: "this is where most programs stop. we don't. five weeks of distribution: channels, content, outreach, growth loops, paid experiments. you learn by doing.",
  },
  {
    label: "weeks 9–10",
    title: "demo day",
    desc: "polish the pitch. tell the story. get on stage in front of investors, press, and the buffalo startup ecosystem.",
  },
];

function TheProgram() {
  const ref = useRef<HTMLElement>(null);
  useScrollReveal(ref);

  return (
    <section
      ref={ref}
      className="bg-black px-6 py-32 md:px-16 md:py-48 lg:px-24"
    >
      <div className="max-w-4xl">
        <p className="reveal text-sm uppercase tracking-[0.2em] text-[#3B82F6]/60">
          the program
        </p>
        <h2 className="reveal mt-6 text-4xl font-bold text-white md:text-5xl">
          problem → build → distribute → demo day.
        </h2>

        <div className="mt-20 space-y-16">
          {phases.map((p) => (
            <div
              key={p.title}
              className="reveal border-l-2 border-[#3B82F6]/20 pl-8"
            >
              <p className="text-xs uppercase tracking-[0.2em] text-[#3B82F6]/50">
                {p.label}
              </p>
              <h3 className="mt-2 text-3xl font-bold text-white md:text-4xl">
                {p.title}
              </h3>
              <p className="mt-4 max-w-lg text-base leading-relaxed text-white/40">
                {p.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   FOR WHO
   ═══════════════════════════════════════════════════════════════════════ */
function ForWho() {
  const ref = useRef<HTMLElement>(null);
  useScrollReveal(ref);

  return (
    <section
      ref={ref}
      className="bg-black px-6 py-32 md:px-16 md:py-48 lg:px-24"
    >
      <div className="max-w-4xl">
        <p className="reveal text-sm uppercase tracking-[0.2em] text-[#3B82F6]/60">
          for who
        </p>

        <div className="mt-12 space-y-20">
          <div className="reveal">
            <h3 className="text-3xl font-bold text-white md:text-4xl">
              pre-builders
            </h3>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-white/40">
              you have an idea — or you want one. you know the resume game is
              dead. you want proof you can build. this gives you the structure,
              the pod, and the deadline to actually do it. by week 10 you have
              something real to show for it.
            </p>
            <p className="mt-4 text-base text-white/30">
              differentiate yourself. ship something. that&rsquo;s the new
              credential.
            </p>
          </div>

          <div className="reveal">
            <h3 className="text-3xl font-bold text-white md:text-4xl">
              active founders
            </h3>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-white/40">
              you&rsquo;re already building. maybe you have users, maybe
              revenue. you need the accountability, the mentor network, and the
              stage. demo day puts your startup in front of investors and press.
            </p>
            <p className="mt-4 text-base text-white/30">
              get the pedestal. get the distribution skills. get the room.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   DEMO DAY
   ═══════════════════════════════════════════════════════════════════════ */
function DemoDay() {
  const ref = useRef<HTMLElement>(null);
  useScrollReveal(ref);

  return (
    <section
      ref={ref}
      className="bg-black px-6 py-32 md:px-16 md:py-48 lg:px-24"
    >
      <div className="max-w-4xl">
        <p className="reveal text-sm uppercase tracking-[0.2em] text-[#3B82F6]/60">
          at the end
        </p>
        <h2 className="reveal mt-6 text-5xl font-bold leading-[1.05] tracking-tight text-white md:text-7xl">
          demo day is real.
        </h2>
        <p className="reveal mt-8 text-lg leading-relaxed text-white/40 md:text-xl">
          investors in the room. 43North scouts in the room. local press in the
          room. you get on stage and show what you built. if the work is real,
          the opportunities follow.
        </p>
        <p className="reveal mt-6 text-base text-white/30">
          this isn&rsquo;t a classroom presentation. it&rsquo;s a launchpad.
        </p>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   OPEN SOURCE
   ═══════════════════════════════════════════════════════════════════════ */
function OpenSource() {
  const ref = useRef<HTMLElement>(null);
  useScrollReveal(ref);

  return (
    <section
      ref={ref}
      className="bg-black px-6 py-32 md:px-16 md:py-48 lg:px-24"
    >
      <div className="max-w-3xl">
        <p className="reveal text-sm uppercase tracking-[0.2em] text-[#3B82F6]/60">
          open source
        </p>
        <h2 className="reveal mt-6 text-4xl font-bold text-white md:text-5xl">
          fork it for your city.
        </h2>
        <p className="reveal mt-8 text-lg leading-relaxed text-white/40 md:text-xl">
          the entire curriculum, the platform, the playbook — it&rsquo;s all
          open source. buffalo doesn&rsquo;t have a monopoly on builders. run
          this in detroit, pittsburgh, anywhere. we&rsquo;ll help.
        </p>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   TIMELINE
   ═══════════════════════════════════════════════════════════════════════ */
function Timeline() {
  const ref = useRef<HTMLElement>(null);
  useScrollReveal(ref);

  const dates = [
    { date: "march 1", event: "applications open" },
    { date: "march 15", event: "applications close" },
    { date: "march 22", event: "kickoff" },
    { date: "early june", event: "demo day" },
  ];

  return (
    <section
      ref={ref}
      className="bg-black px-6 py-32 md:px-16 md:py-48 lg:px-24"
    >
      <div className="max-w-3xl">
        <p className="reveal text-sm uppercase tracking-[0.2em] text-[#3B82F6]/60">
          timeline — spring 2026
        </p>

        <div className="mt-12 space-y-8">
          {dates.map((d) => (
            <div
              key={d.date}
              className="reveal flex items-baseline gap-8 border-b border-white/5 pb-6"
            >
              <span className="w-32 shrink-0 text-lg font-bold text-[#3B82F6]">
                {d.date}
              </span>
              <span className="text-lg text-white/50">{d.event}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   FINAL CTA
   ═══════════════════════════════════════════════════════════════════════ */
function FinalCTA() {
  const ref = useRef<HTMLElement>(null);
  useScrollReveal(ref);

  return (
    <section ref={ref} className="bg-black px-6 pb-32 pt-16 md:px-16 lg:px-24">
      <div className="border-t border-white/10 pt-32">
        <div className="reveal">
          <p className="text-sm uppercase tracking-[0.2em] text-white/30">
            spring 2026 · buffalo, ny
          </p>
          <h2 className="mt-6 text-5xl font-bold tracking-tight text-white md:text-7xl">
            ready to build?
          </h2>
          <p className="mt-6 max-w-lg text-lg text-white/40">
            everyone can build now. the question is whether anyone will notice.
            we teach you how to make them notice.
          </p>

          <div className="mt-12">
            <Link
              href="/apply"
              className="inline-block border border-[#3B82F6] bg-[#3B82F6] px-12 py-5 text-sm font-medium uppercase tracking-[0.2em] text-white transition-colors hover:bg-[#2563EB]"
            >
              Apply by March 15
            </Link>
          </div>
        </div>

        <div className="mt-32 flex items-center justify-between text-xs text-white/20">
          <span>buffalo projects © 2026</span>
          <span>free · open source · for builders 🦬</span>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   EXPORT
   ═══════════════════════════════════════════════════════════════════════ */
export function HomeScreen() {
  return (
    <main className="bg-black">
      <Hero />
      <WhatIsThis />
      <TheProgram />
      <ForWho />
      <DemoDay />
      <OpenSource />
      <Timeline />
      <FinalCTA />
    </main>
  );
}
