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
  },
  {
    title: "Opt-in Workshops",
    desc: "Live Zoom sessions led by mentors. Open to everyone. Recorded for later.",
  },
  {
    title: "Cohort",
    desc: "10 weeks. Pods. Accountability. Demo Day.",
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
    if (!mainRef.current) {return;}

    const ctx = gsap.context(() => {
      // Hero entrance
      const glow = mainRef.current?.querySelector(".hero-glow");
      if (glow) {
        gsap.fromTo(glow, { opacity: 0 }, { opacity: 1, duration: 3, ease: "power2.out" });
      }

      const els = mainRef.current?.querySelectorAll(".hero-stagger");
      if (els?.length) {
        gsap.fromTo(
          els,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 1.2, stagger: 0.15, ease: "power3.out", delay: 0.5 }
        );
      }

      // Mesh rotation
      const mesh = mainRef.current?.querySelector(".mesh-rotate");
      if (mesh) {
        gsap.to(mesh, { rotation: 360, duration: 120, ease: "none", repeat: -1 });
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
          }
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
            }
          );
        }
      });
    }, mainRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={mainRef} className="relative bg-black text-white selection:bg-[#3B82F6]/30">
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
          <h1 className="hero-stagger text-[clamp(3.5rem,10vw,9rem)] font-bold leading-[0.95] tracking-tight opacity-0">
            Buffalo
            <br />
            Projects
          </h1>
          <p className="hero-stagger mx-auto mt-8 max-w-lg text-xl leading-relaxed text-white/60 opacity-0">
            A free, open, AI-native builder program.
          </p>
          <p className="hero-stagger mx-auto mt-4 max-w-md text-base text-white/40 opacity-0">
            Everyone can build now. The bottleneck is taste and distribution.
          </p>
          <div className="hero-stagger mt-12 flex flex-col items-center gap-4 sm:flex-row sm:justify-center opacity-0">
            <Link
              href="/apply"
              className="rounded-full bg-[#3B82F6] px-10 py-4 text-sm font-semibold text-white transition-all hover:bg-[#2563EB] hover:scale-[1.02] hover:shadow-[0_0_50px_rgba(59,130,246,0.3)]"
            >
              Apply for Cohort 1
            </Link>
            <Link
              href="/curriculum"
              className="rounded-full border border-white/10 px-10 py-4 text-sm font-semibold text-white/70 transition-all hover:border-white/30 hover:text-white"
            >
              Read the Curriculum
            </Link>
          </div>
          <p className="hero-stagger mt-8 text-sm text-white/30 opacity-0">
            Spring 2026 · Buffalo, NY · Free
          </p>
        </div>
      </section>

      {/* ═══ THREE LAYERS ═══ */}
      <section className="mx-auto max-w-4xl px-6 py-32">
        <h2 className="fade-up text-xs uppercase tracking-[0.25em] text-[#3B82F6]/60">
          Three layers
        </h2>
        <div className="stagger-group mt-16 space-y-16">
          {layers.map((l) => (
            <div key={l.title} className="stagger-item">
              <h3 className="text-2xl font-bold text-white md:text-3xl">{l.title}</h3>
              <p className="mt-3 max-w-lg text-lg text-white/40">{l.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ═══ TWO TRACKS ═══ */}
      <section className="mx-auto max-w-4xl px-6 py-32">
        <h2 className="fade-up text-xs uppercase tracking-[0.25em] text-[#3B82F6]/60">
          Two tracks
        </h2>
        <div className="stagger-group mt-16 grid gap-12 md:grid-cols-2">
          {tracks.map((t) => (
            <div key={t.title} className="stagger-item">
              <span className="text-4xl">{t.emoji}</span>
              <h3 className="mt-4 text-2xl font-bold text-white">{t.title}</h3>
              <p className="mt-3 text-lg text-white/40">{t.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ═══ TIMELINE ═══ */}
      <section className="mx-auto max-w-4xl px-6 py-32">
        <h2 className="fade-up text-xs uppercase tracking-[0.25em] text-[#3B82F6]/60">
          Timeline
        </h2>
        <div className="stagger-group mt-16 space-y-8">
          {timeline.map((t) => (
            <div
              key={t.label}
              className="stagger-item flex items-baseline justify-between border-b border-white/5 pb-4"
            >
              <span className={`text-lg ${t.active ? "text-[#3B82F6] font-semibold" : "text-white/70"}`}>
                {t.label}
              </span>
              <span className={`text-sm ${t.active ? "text-[#3B82F6]" : "text-white/30"}`}>
                {t.date}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ═══ MENTORS ═══ */}
      <section className="mx-auto max-w-4xl px-6 py-32 text-center">
        <h2 className="fade-up text-3xl font-bold text-white md:text-4xl">
          Want to teach?
        </h2>
        <p className="fade-up mx-auto mt-6 max-w-md text-lg text-white/40">
          Mentors volunteer to lead sessions on topics they know. Pick your topic. Set your schedule.
        </p>
        <div className="fade-up mt-10">
          <Link
            href="/mentor"
            className="inline-block rounded-full border border-[#3B82F6] px-10 py-4 text-sm font-semibold text-[#3B82F6] transition-all hover:bg-[#3B82F6] hover:text-white"
          >
            Become a Mentor
          </Link>
        </div>
      </section>

      {/* ═══ FOOTER ═══ */}
      <footer className="border-t border-white/5 px-6 py-16">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-8 md:flex-row md:justify-between">
          <span className="font-mono text-sm text-white/20">BUFFALO PROJECTS</span>
          <div className="flex gap-8 text-sm text-white/30">
            <Link href="/curriculum" className="transition-colors hover:text-white/60">
              Curriculum
            </Link>
            <Link href="/apply" className="transition-colors hover:text-white/60">
              Apply
            </Link>
            <Link href="/mentor" className="transition-colors hover:text-white/60">
              Mentor
            </Link>
            <a href="https://discord.gg/buffaloprojects" className="transition-colors hover:text-white/60">
              Discord
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
