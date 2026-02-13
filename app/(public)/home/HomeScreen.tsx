"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { useEffect, useRef } from "react";

gsap.registerPlugin(ScrollTrigger);

const timeline = [
  { label: "Applications open", date: "Now", active: true },
  { label: "Info Session #1", date: "March 4 (Tuesday)" },
  { label: "Info Session #2", date: "March 11 (Tuesday)" },
  { label: "Applications close", date: "March 14" },
  { label: "Pods assigned", date: "March 17–19" },
  { label: "Kickoff", date: "March 22 (Saturday)" },
  { label: "Demo Day", date: "May 31 (Saturday)" },
];

const layers = [
  {
    title: "Open Curriculum",
    desc: "Full syllabus online. Templates, frameworks, resources. Anyone, anytime.",
    width: "max-w-6xl",
  },
  {
    title: "Opt-in Workshops",
    desc: "Live Zoom sessions led by mentors. Open to everyone. Recorded for later.",
    width: "max-w-4xl",
  },
  {
    title: "Cohort",
    desc: "10 weeks. Pods. Accountability. Demo Day.",
    width: "max-w-2xl",
  },
];

const tracks = [
  {
    emoji: "🔨",
    title: "Builder",
    desc: "Ship a product. Get 100 users. Present at Demo Day.",
  },
  {
    emoji: "⚡",
    title: "Operator",
    desc: "Learn AI-native skills. Build a portfolio project. Showcase it.",
  },
];

export function HomeScreen() {
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mainRef.current) {
      return;
    }

    const ctx = gsap.context(() => {
      // Hero entrance
      const glow = mainRef.current?.querySelector(".hero-glow");
      if (glow) {
        gsap.fromTo(
          glow,
          { opacity: 0 },
          { opacity: 1, duration: 3, ease: "power2.out" },
        );
      }

      const els = mainRef.current?.querySelectorAll(".hero-stagger");
      if (els?.length) {
        gsap.fromTo(
          els,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 1.2,
            stagger: 0.15,
            ease: "power3.out",
            delay: 0.5,
          },
        );
      }

      // Mesh rotation
      const mesh = mainRef.current?.querySelector(".mesh-rotate");
      if (mesh) {
        gsap.to(mesh, {
          rotation: 360,
          duration: 120,
          ease: "none",
          repeat: -1,
        });
      }

      // Float orbs
      gsap.utils.toArray<HTMLElement>(".float-orb").forEach((el, i) => {
        gsap.to(el, {
          y: i % 2 === 0 ? -30 : 30,
          x: i % 3 === 0 ? 20 : -15,
          duration: 10 + i * 4,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });
      });

      // Scroll-triggered fade-ups
      gsap.utils.toArray<HTMLElement>(".fade-up").forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 40 },
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: "power3.out",
            scrollTrigger: { trigger: el, start: "top 85%", once: true },
          },
        );
      });

      // Stagger groups
      gsap.utils.toArray<HTMLElement>(".stagger-group").forEach((group) => {
        const children = group.querySelectorAll(".stagger-item");
        if (children.length) {
          gsap.fromTo(
            children,
            { opacity: 0, y: 30 },
            {
              opacity: 1,
              y: 0,
              duration: 0.6,
              stagger: 0.1,
              ease: "power3.out",
              scrollTrigger: { trigger: group, start: "top 85%", once: true },
            },
          );
        }
      });
    }, mainRef);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={mainRef}
      className="relative bg-black text-white selection:bg-[#3B82F6]/30"
    >
      {/* ═══ HERO ═══ */}
      <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6">
        {/* Mesh gradient background */}
        <div className="hero-glow pointer-events-none absolute inset-0 opacity-0">
          <div className="mesh-rotate absolute left-1/2 top-1/2 h-[140vh] w-[140vh] -translate-x-1/2 -translate-y-1/2">
            <div className="float-orb absolute left-[10%] top-[20%] h-[45%] w-[45%] rounded-full bg-[#3B82F6]/25 blur-[120px]" />
            <div className="float-orb absolute right-[10%] top-[15%] h-[35%] w-[35%] rounded-full bg-[#A855F7]/20 blur-[100px]" />
            <div className="float-orb absolute bottom-[15%] left-[25%] h-[40%] w-[40%] rounded-full bg-[#EC4899]/15 blur-[110px]" />
            <div className="float-orb absolute bottom-[25%] right-[20%] h-[30%] w-[30%] rounded-full bg-[#06B6D4]/18 blur-[100px]" />
            <div className="float-orb absolute left-[40%] top-[40%] h-[35%] w-[35%] rounded-full bg-[#10B981]/12 blur-[90px]" />
            <div className="float-orb absolute right-[35%] top-[10%] h-[25%] w-[25%] rounded-full bg-[#F59E0B]/10 blur-[80px]" />
          </div>
        </div>

        {/* Noise */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
            backgroundRepeat: "repeat",
            backgroundSize: "128px 128px",
          }}
        />

        <div className="relative text-center">
          <h1 className="hero-stagger text-5xl font-bold leading-[0.95] tracking-tight text-white opacity-0 md:text-7xl lg:text-[9rem]">
            Buffalo
            <br />
            Projects
          </h1>
          <p className="hero-stagger mx-auto mt-8 max-w-lg text-xl leading-relaxed text-white/70 opacity-0">
            A free, open, AI-native builder program.
          </p>
          <p className="hero-stagger mx-auto mt-4 max-w-md text-base text-white/50 opacity-0">
            Everyone can build now. The bottleneck is taste and distribution.
          </p>
          <div className="hero-stagger mt-12 flex flex-col items-center gap-4 opacity-0 sm:flex-row sm:justify-center">
            <Link
              href="/apply"
              className="rounded-full bg-[#3B82F6] px-10 py-4 text-sm font-semibold text-white transition-all hover:scale-[1.02] hover:bg-[#2563EB] hover:shadow-[0_0_30px_rgba(59,130,246,0.3)]"
            >
              Apply for Cohort 1
            </Link>
            <Link
              href="/curriculum"
              className="rounded-full border border-white/[0.15] px-10 py-4 text-sm font-semibold text-white/80 transition-all hover:border-white/[0.3] hover:text-white"
            >
              Read the Curriculum
            </Link>
          </div>
          <p className="hero-stagger mt-8 text-sm text-white/40 opacity-0">
            Spring 2026 · Buffalo, NY · Free
          </p>
        </div>
      </section>

      {/* ═══ THREE LAYERS ═══ */}
      <section className="py-32 md:py-40">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="fade-up text-left text-xs uppercase tracking-[0.25em] text-white/40">
            Three layers
          </h2>
          <p className="fade-up mt-4 max-w-xl text-left text-lg text-white/60">
            Use as much or as little as you want. Everything is open.
          </p>
          <div className="stagger-group mt-20 space-y-6">
            {layers.map((l, i) => (
              <div
                key={l.title}
                className={`stagger-item ${l.width} mx-auto rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-8 backdrop-blur-sm transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_8px_40px_rgba(255,255,255,0.04)] md:p-10 ${i === 0 ? "" : ""}`}
              >
                <h3 className="text-2xl font-bold text-white md:text-3xl">
                  {l.title}
                </h3>
                <p className="mt-3 max-w-lg text-lg leading-relaxed text-white/60">
                  {l.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ TWO TRACKS ═══ */}
      <section className="py-32 md:py-40">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="fade-up text-center text-xs uppercase tracking-[0.25em] text-white/40">
            Two tracks
          </h2>
          <div className="stagger-group mt-16 grid gap-8 md:grid-cols-2">
            {tracks.map((t) => (
              <div
                key={t.title}
                className="stagger-item rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-10 backdrop-blur-sm transition-all duration-500 hover:-translate-y-1 hover:border-white/[0.15] hover:shadow-[0_8px_40px_rgba(255,255,255,0.04)]"
              >
                <span className="text-4xl">{t.emoji}</span>
                <h3 className="mt-4 text-2xl font-bold text-white">
                  {t.title}
                </h3>
                <p className="mt-3 text-lg leading-relaxed text-white/60">
                  {t.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ TIMELINE ═══ */}
      <section className="py-32 md:py-40">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="fade-up text-left text-xs uppercase tracking-[0.25em] text-white/40">
            Timeline
          </h2>

          {/* Desktop: horizontal */}
          <div className="stagger-group mt-16 hidden md:block">
            <div className="relative">
              {/* Connecting line */}
              <div className="absolute left-0 right-0 top-3 h-px bg-white/[0.08]" />
              <div className="flex justify-between">
                {timeline.map((t) => (
                  <div key={t.label} className="stagger-item relative flex flex-col items-center text-center" style={{ width: `${100 / timeline.length}%` }}>
                    {/* Dot */}
                    <div
                      className={`relative z-10 h-6 w-6 rounded-full border-2 ${
                        t.active
                          ? "border-[#3B82F6] bg-[#3B82F6] shadow-[0_0_20px_rgba(59,130,246,0.4)]"
                          : "border-white/[0.15] bg-black"
                      }`}
                    />
                    <span
                      className={`mt-4 text-sm font-medium ${
                        t.active ? "text-white" : "text-white/60"
                      }`}
                    >
                      {t.label}
                    </span>
                    <span
                      className={`mt-1 text-xs ${
                        t.active ? "text-[#3B82F6]" : "text-white/40"
                      }`}
                    >
                      {t.date}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Mobile: vertical */}
          <div className="stagger-group mt-16 md:hidden">
            <div className="relative ml-3">
              {/* Vertical line */}
              <div className="absolute bottom-0 left-0 top-0 w-px bg-white/[0.08]" />
              <div className="space-y-8">
                {timeline.map((t) => (
                  <div key={t.label} className="stagger-item relative flex items-start gap-6 pl-8">
                    {/* Dot */}
                    <div
                      className={`absolute left-0 top-1 h-5 w-5 -translate-x-[10px] rounded-full border-2 ${
                        t.active
                          ? "border-[#3B82F6] bg-[#3B82F6] shadow-[0_0_20px_rgba(59,130,246,0.4)]"
                          : "border-white/[0.15] bg-black"
                      }`}
                    />
                    <div>
                      <span
                        className={`text-base font-medium ${
                          t.active ? "text-white" : "text-white/70"
                        }`}
                      >
                        {t.label}
                      </span>
                      <span
                        className={`ml-3 text-sm ${
                          t.active ? "text-[#3B82F6]" : "text-white/40"
                        }`}
                      >
                        {t.date}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ MENTORS ═══ */}
      <section className="py-32 md:py-40">
        <div className="mx-auto max-w-6xl px-6 text-center">
          <h2 className="fade-up text-3xl font-bold text-white md:text-5xl">
            Want to teach?
          </h2>
          <p className="fade-up mx-auto mt-6 max-w-md text-lg leading-relaxed text-white/60">
            Mentors volunteer to lead sessions on topics they know. Pick your
            topic. Set your schedule.
          </p>
          <div className="fade-up mt-10">
            <Link
              href="/mentor"
              className="inline-block rounded-full border border-white/[0.15] px-10 py-4 text-sm font-semibold text-white/80 transition-all hover:border-white/[0.3] hover:text-white"
            >
              Become a Mentor
            </Link>
          </div>
        </div>
      </section>

      {/* ═══ FOOTER ═══ */}
      <footer className="border-t border-white/[0.08] px-6 py-16">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-8 md:flex-row md:justify-between">
          <span className="font-mono text-sm text-white/40">
            BUFFALO PROJECTS
          </span>
          <div className="flex gap-8 text-sm text-white/40">
            <Link
              href="/curriculum"
              className="transition-colors hover:text-white"
            >
              Curriculum
            </Link>
            <Link
              href="/apply"
              className="transition-colors hover:text-white"
            >
              Apply
            </Link>
            <Link
              href="/mentor"
              className="transition-colors hover:text-white"
            >
              Mentor
            </Link>
            <a
              href="https://discord.gg/buffaloprojects"
              className="transition-colors hover:text-white"
            >
              Discord
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
