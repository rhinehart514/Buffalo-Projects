"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { useEffect, useRef } from "react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

/* ═══════════════════════════════════════════════════════════════════════
   SCROLL TEXT REVEAL — words go from dim to bright as you scroll through
   ═══════════════════════════════════════════════════════════════════════ */
function ScrollRevealText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const containerRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const words = containerRef.current.querySelectorAll(".word");

    gsap.fromTo(
      words,
      { opacity: 0.15 },
      {
        opacity: 1,
        stagger: 0.05,
        ease: "none",
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top 80%",
          end: "bottom 40%",
          scrub: 1,
        },
      },
    );

    return () => ScrollTrigger.getAll().forEach((t) => t.kill());
  }, []);

  return (
    <p ref={containerRef} className={className}>
      {text.split(" ").map((word, i) => (
        <span key={i} className="word inline-block mr-[0.3em]">
          {word}
        </span>
      ))}
    </p>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   CHARACTER STAGGER — headline reveals character by character
   ═══════════════════════════════════════════════════════════════════════ */
function CharacterReveal({
  text,
  className = "",
  delay = 0,
}: {
  text: string;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chars = ref.current.querySelectorAll(".char");

    gsap.fromTo(
      chars,
      { opacity: 0, y: 40 },
      {
        opacity: 1,
        y: 0,
        stagger: 0.03,
        duration: 0.6,
        ease: "power3.out",
        delay,
      },
    );
  }, [delay]);

  return (
    <h1 ref={ref} className={className}>
      {text.split("").map((char, i) => (
        <span
          key={i}
          className="char inline-block"
          style={{ whiteSpace: char === " " ? "pre" : undefined }}
        >
          {char === " " ? "\u00A0" : char}
        </span>
      ))}
    </h1>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   PINNED HERO — stays fixed while content within transforms
   ═══════════════════════════════════════════════════════════════════════ */
function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sectionRef.current) return;
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: sectionRef.current,
        start: "top top",
        end: "+=100%",
        pin: true,
        scrub: 1,
      },
    });

    tl.fromTo(
      subtitleRef.current,
      { opacity: 0, y: 30 },
      { opacity: 1, y: 0, duration: 0.5 },
      0.3,
    );
    tl.fromTo(
      ctaRef.current,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.4 },
      0.6,
    );

    return () => ScrollTrigger.getAll().forEach((t) => t.kill());
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative flex min-h-screen items-end bg-black px-6 pb-20 md:px-16 lg:px-24"
    >
      {/* Giant background number */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-end overflow-hidden pr-8 md:pr-16">
        <span className="select-none text-[20rem] font-bold leading-none text-white/[0.03] md:text-[30rem] lg:text-[40rem]">
          10
        </span>
      </div>

      <div className="relative z-10 max-w-5xl">
        <CharacterReveal
          text="this is not a class."
          className="text-5xl font-bold tracking-tight text-white md:text-7xl lg:text-[6rem] lg:leading-[0.95]"
        />

        <p
          ref={subtitleRef}
          className="mt-8 max-w-lg text-lg leading-relaxed text-white/40 opacity-0 md:text-xl"
        >
          or a bootcamp. or a lecture series. we won&rsquo;t teach you
          entrepreneurship theory.
          <br />
          <span className="text-white/60">that stuff is everywhere and it doesn&rsquo;t work.</span>
        </p>

        <div ref={ctaRef} className="mt-16 opacity-0">
          <Link
            href="/apply"
            className="group inline-flex items-center gap-4 text-sm font-medium uppercase tracking-[0.2em] text-white/70 transition-colors hover:text-white"
          >
            <span>Apply for Spring 2026</span>
            <span className="inline-block h-px w-12 bg-white/30 transition-all group-hover:w-20 group-hover:bg-white" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   THE PITCH — scroll-reveal paragraph
   ═══════════════════════════════════════════════════════════════════════ */
function ThePitch() {
  return (
    <section className="relative bg-black px-6 py-32 md:px-16 md:py-48 lg:px-24">
      <div className="max-w-4xl">
        <ScrollRevealText
          text="you show up with an idea. you build it. you ship it. in 10 weeks. alongside a pod of builders who hold you accountable. every week you make progress or you explain why you didn't."
          className="text-3xl font-medium leading-[1.4] tracking-tight text-white md:text-5xl md:leading-[1.3]"
        />
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   EXPANDING TRACKS — three columns that expand on hover
   ═══════════════════════════════════════════════════════════════════════ */
const tracks = [
  {
    label: "01",
    title: "start something",
    desc: "you want to build a company, a product, a service. you might have an idea or you might not. by week 10 you'll have one that's validated and shipped.",
  },
  {
    label: "02",
    title: "already building",
    desc: "you're a founder. you have a product, maybe users. you need the pod, the accountability, and the stage at demo day.",
  },
  {
    label: "03",
    title: "build where you are",
    desc: "you're not starting a company. you're fixing something at your job, your org, your campus. nurses, marketers, managers — operators who build.",
  },
];

function Tracks() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!sectionRef.current) return;
    gsap.fromTo(
      sectionRef.current.querySelectorAll(".track-col"),
      { opacity: 0, y: 60 },
      {
        opacity: 1,
        y: 0,
        stagger: 0.15,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 70%",
        },
      },
    );
  }, []);

  return (
    <section
      ref={sectionRef}
      className="bg-black px-6 py-32 md:px-16 md:py-48 lg:px-24"
    >
      <p className="mb-16 text-sm uppercase tracking-[0.2em] text-white/30">
        three types of people do this
      </p>

      <div className="grid gap-px md:grid-cols-3">
        {tracks.map((t) => (
          <div
            key={t.label}
            className="track-col group relative border-t border-white/10 py-10 transition-all duration-500 md:px-8 md:py-16"
          >
            {/* Hover fill */}
            <div className="absolute inset-0 bg-white/0 transition-all duration-500 group-hover:bg-white/[0.04]" />

            <div className="relative">
              <span className="text-xs font-medium text-white/20">
                {t.label}
              </span>
              <h3 className="mt-4 text-2xl font-bold text-white md:text-3xl lg:text-4xl">
                {t.title}
              </h3>
              <p className="mt-6 max-w-sm text-base leading-relaxed text-white/40 transition-colors duration-300 group-hover:text-white/60">
                {t.desc}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   HORIZONTAL SCROLL — 10 weeks as a horizontal scrolling strip
   ═══════════════════════════════════════════════════════════════════════ */
const weeks = [
  { num: "00", title: "kickoff", sub: "meet your pod" },
  { num: "01", title: "validate", sub: "talk to real people" },
  { num: "02", title: "design", sub: "simplest version" },
  { num: "03", title: "build v1", sub: "make it real" },
  { num: "04", title: "first users", sub: "put it in hands" },
  { num: "05", title: "iterate", sub: "kill your darlings" },
  { num: "06", title: "model", sub: "how it sustains" },
  { num: "07", title: "polish", sub: "production quality" },
  { num: "08", title: "growth", sub: "get it out there" },
  { num: "09", title: "pitch prep", sub: "tell the story" },
  { num: "10", title: "demo day", sub: "ship it publicly" },
];

function WeeksStrip() {
  const containerRef = useRef<HTMLElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || !stripRef.current) return;

    const totalScroll =
      stripRef.current.scrollWidth - containerRef.current.offsetWidth;

    gsap.to(stripRef.current, {
      x: -totalScroll,
      ease: "none",
      scrollTrigger: {
        trigger: containerRef.current,
        start: "top top",
        end: `+=${totalScroll}`,
        pin: true,
        scrub: 1,
        anticipatePin: 1,
      },
    });

    return () => ScrollTrigger.getAll().forEach((t) => t.kill());
  }, []);

  return (
    <section
      ref={containerRef}
      className="relative overflow-hidden bg-black"
      style={{ height: "100vh" }}
    >
      <div className="absolute left-6 top-12 z-10 md:left-16 lg:left-24">
        <p className="text-sm uppercase tracking-[0.2em] text-white/30">
          the 10 weeks
        </p>
      </div>

      <div
        ref={stripRef}
        className="absolute top-0 flex h-full items-center"
        style={{ willChange: "transform" }}
      >
        {weeks.map((w) => (
          <div
            key={w.num}
            className="flex h-full w-[85vw] flex-shrink-0 flex-col justify-end border-r border-white/5 px-8 pb-20 md:w-[50vw] md:px-16 lg:w-[35vw]"
          >
            <span className="text-[8rem] font-bold leading-none text-white/[0.06] md:text-[12rem]">
              {w.num}
            </span>
            <h3 className="-mt-4 text-3xl font-bold text-white md:text-4xl">
              {w.title}
            </h3>
            <p className="mt-3 text-base text-white/40">{w.sub}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   AI SECTION — split layout, pinned left, scrolling right
   ═══════════════════════════════════════════════════════════════════════ */
function AISection() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!sectionRef.current) return;
    const text = sectionRef.current.querySelector(".ai-text");

    gsap.fromTo(
      text,
      { opacity: 0, x: 40 },
      {
        opacity: 1,
        x: 0,
        duration: 1,
        ease: "power3.out",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 60%",
        },
      },
    );
  }, []);

  return (
    <section
      ref={sectionRef}
      className="grid min-h-screen bg-black md:grid-cols-2"
    >
      {/* Left — big text */}
      <div className="flex items-center border-r border-white/5 px-6 py-32 md:px-16 lg:px-24">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-white/30">
            how you build here
          </p>
          <h2 className="mt-6 text-4xl font-bold leading-[1.1] text-white md:text-6xl lg:text-7xl">
            ai is the
            <br />
            method.
          </h2>
        </div>
      </div>

      {/* Right — supporting text */}
      <div className="ai-text flex items-center px-6 py-32 md:px-16 lg:px-24">
        <div className="max-w-md">
          <p className="text-lg leading-relaxed text-white/50 md:text-xl">
            not a workshop. not a module. every single week you use ai to do
            what would&rsquo;ve taken 10&times; longer without it.
          </p>
          <p className="mt-6 text-lg leading-relaxed text-white/50 md:text-xl">
            by demo day, you&rsquo;ve shipped something that would&rsquo;ve
            needed a team of ten two years ago. the audience sees it. the lesson
            is visceral.
          </p>
          <p className="mt-8 text-base text-white/30">
            the tools change monthly. the skill of adapting doesn&rsquo;t. that&rsquo;s
            what we actually teach.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   DEMO DAY — full bleed statement with counter
   ═══════════════════════════════════════════════════════════════════════ */
function DemoDay() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!sectionRef.current) return;

    gsap.fromTo(
      sectionRef.current.querySelector(".demo-headline"),
      { opacity: 0, scale: 0.95 },
      {
        opacity: 1,
        scale: 1,
        duration: 1.2,
        ease: "power3.out",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 60%",
        },
      },
    );
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative flex min-h-screen items-center bg-black px-6 md:px-16 lg:px-24"
    >
      <div className="max-w-6xl">
        <p className="text-sm uppercase tracking-[0.2em] text-white/30">
          at the end
        </p>
        <h2 className="demo-headline mt-6 text-5xl font-bold leading-[1.05] tracking-tight text-white md:text-7xl lg:text-8xl">
          projects get
          <br />
          a stage.
        </h2>
        <div className="mt-16 grid gap-16 md:grid-cols-3">
          <div>
            <p className="text-4xl font-bold text-white">investors</p>
            <p className="mt-2 text-base text-white/40">
              buffalo angels, 43north scouts, local vcs
            </p>
          </div>
          <div>
            <p className="text-4xl font-bold text-white">founders</p>
            <p className="mt-2 text-base text-white/40">
              people who&rsquo;ve done what you&rsquo;re doing
            </p>
          </div>
          <div>
            <p className="text-4xl font-bold text-white">press</p>
            <p className="mt-2 text-base text-white/40">
              the story writes itself when the work is real
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   FINAL CTA — full-width expanding bar
   ═══════════════════════════════════════════════════════════════════════ */
function FinalCTA() {
  return (
    <section className="bg-black px-6 pb-32 pt-16 md:px-16 lg:px-24">
      <div className="border-t border-white/10 pt-32">
        <div className="flex flex-col justify-between gap-16 md:flex-row md:items-end">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-white/30">
              spring 2026 · buffalo, ny
            </p>
            <h2 className="mt-4 text-5xl font-bold tracking-tight text-white md:text-7xl">
              ready?
            </h2>
          </div>

          <div className="pb-2">
            <Link
              href="/apply"
              className="group relative inline-block overflow-hidden border border-white px-12 py-5 text-sm font-medium uppercase tracking-[0.2em] text-white transition-colors hover:bg-white hover:text-black"
            >
              <span className="relative z-10">Apply by March 15</span>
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
      <ThePitch />
      <Tracks />
      <WeeksStrip />
      <AISection />
      <DemoDay />
      <FinalCTA />
    </main>
  );
}
