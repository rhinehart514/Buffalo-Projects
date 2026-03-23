"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { useAuthStore } from "@/stores/authStore";

/*
 * "Honest Work" design language
 *
 * - Warm dark background (#111114), not cold black
 * - Content IS the design — real names, real milestones, real Buffalo references
 * - Monospace for structural text (labels, dates, statuses, tags) — the voice of the system
 * - Left-border accent cards as THE component motif (proof page DNA)
 * - Blue primary + amber warmth for activity signals
 * - Visible vertical structure — rule lines, left-aligned spine
 * - "Fiercely friendly" — warm, direct, unpretentious
 */

const bg = {
  base: "bg-[#111114]",
  elevated: "bg-[#18181c]",
  card: "bg-[#1a1a1f]",
};
const border = "border-white/[0.08]";
const rule = "border-white/[0.06]";
const mono = "font-mono text-xs tracking-[0.2em] uppercase";

function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const prefersReducedMotion =
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;
  useEffect(() => {
    if (prefersReducedMotion) {
      setOn(true);
      return;
    }
    const el = ref.current;
    if (!el) {
      return;
    }
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setTimeout(() => setOn(true), delay);
          obs.unobserve(el);
        }
      },
      { threshold: 0.12 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [delay, prefersReducedMotion]);
  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out will-change-transform ${on ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"} ${className}`}
    >
      {children}
    </div>
  );
}

/* ─── Data ──────────────────────────────────────────────────────────── */

const steps = [
  {
    num: "01",
    title: "Build something real",
    desc: "Join a 5-week cohort. Pick your track — startup or operator. Ship milestones every week with your pod of 4-6 builders.",
    link: { label: "See the program", href: "/program" },
  },
  {
    num: "02",
    title: "Your proof page goes live",
    desc: "Everything you build becomes a living proof page at buffaloprojects.com/b/you. Your journey, your impact, your tech stack — auto-updated from GitHub.",
    link: { label: "Browse builders", href: "/builders" },
  },
  {
    num: "03",
    title: "Opportunities find you",
    desc: "Your proof page connects you to internships, jobs, grants, and mentorship in the WNY ecosystem. You build. We match.",
    link: { label: "See opportunities", href: "/opportunities" },
  },
];

const tracks = [
  {
    id: "builder",
    label: "Builder Track",
    heading: "I have something I want to ship.",
    body: "An app, a product, a company. Validate your idea, build it in public, and pitch at Demo Day.",
    outcome: "Idea → working product",
    href: "/program#curriculum",
  },
  {
    id: "operator",
    label: "Operator Track",
    heading: "I want to build something that changes how I work.",
    body: "Automate a workflow, redesign a process, solve a problem your team actually has. Ship it and show the impact.",
    outcome: "Problem → measurable impact",
    href: "/program#curriculum",
  },
];

/* ─── Page ──────────────────────────────────────────────────────────── */

export function HomeScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const isAuthenticated = !authLoading && !!user;

  return (
    <div className={`${bg.base} text-white selection:bg-blue-400/20 overflow-x-hidden`}>

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="relative min-h-[100svh] flex flex-col justify-end pb-16 md:pb-24 pt-24 px-6 md:px-12 lg:px-20">
        <div className="max-w-6xl">
          <Reveal>
            <p className={`${mono} text-blue-400/60 mb-5`}>
              Open builder community · Buffalo, NY
            </p>
          </Reveal>
          <Reveal delay={60}>
            <h1 className="text-[clamp(3rem,10vw,7.5rem)] font-bold leading-[0.88] tracking-[-0.04em] max-w-4xl">
              <span className="text-[#f0ece6]">Buffalo</span>
              <br />
              <span className="text-blue-400">Projects</span>
            </h1>
          </Reveal>
          <Reveal delay={140}>
            <p className="mt-8 text-base md:text-lg text-white/55 max-w-lg leading-relaxed">
              Build something real over 5 weeks. Get a living proof page that
              auto-updates from your actual work. Connect to opportunities in
              WNY.
            </p>
          </Reveal>
          <Reveal delay={200}>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href={isAuthenticated ? "/dashboard" : "/apply"}
                className="group inline-flex items-center gap-2 text-sm font-medium text-[#111114] bg-[#f0ece6] px-6 py-3 rounded hover:bg-white transition-colors"
              >
                {isAuthenticated ? "Go to dashboard" : "Apply for Cohort 1"}
                <span className="inline-block transition-transform group-hover:translate-x-0.5">
                  →
                </span>
              </Link>
              <Link
                href="/builders"
                className="text-sm text-white/40 hover:text-white/70 transition-colors"
              >
                Browse builders
              </Link>
              {!isAuthenticated && (
                <Link
                  href="/signin"
                  className="text-sm text-white/30 hover:text-white/50 transition-colors"
                >
                  Sign in
                </Link>
              )}
            </div>
          </Reveal>
          <Reveal delay={260}>
            <p className="mt-6 font-mono text-xs text-amber-500/50">
              Spring 2026 · Starts April 7 · Free · Open to everyone
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── How it works — vertical spine ────────────────────────────── */}
      <section
        id="how-it-works"
        className={`py-20 md:py-28 px-6 md:px-12 lg:px-20 border-t ${rule}`}
      >
        <div className="max-w-5xl">
          <Reveal>
            <p className={`${mono} text-blue-400/60 mb-4`}>How it works</p>
            <p className="text-sm text-white/45 max-w-sm leading-relaxed mb-14">
              Five weeks. One proof page. Opportunities that find you.
            </p>
          </Reveal>
          <div className="relative">
            {/* Vertical spine */}
            <div className="absolute left-[11px] top-0 bottom-0 w-px bg-white/[0.06]" />

            {steps.map((s, i) => (
              <Reveal key={s.num} delay={i * 70}>
                <div className="relative flex gap-8 pb-12 last:pb-0">
                  {/* Node on spine */}
                  <div className="relative z-10 shrink-0">
                    <div className="w-[23px] h-[23px] rounded-full border-2 border-white/20 bg-[#111114] flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-blue-400/40" />
                    </div>
                  </div>
                  {/* Content */}
                  <div className="flex-1 -mt-0.5">
                    <p className="font-mono text-[10px] text-white/30 mb-2">{s.num}</p>
                    <h3 className="text-xl md:text-2xl font-semibold text-[#f0ece6] tracking-tight">
                      {s.title}
                    </h3>
                    <p className="mt-2 text-sm text-white/50 leading-relaxed max-w-md">
                      {s.desc}
                    </p>
                    <Link
                      href={s.link.href}
                      className="inline-flex items-center gap-1.5 mt-3 text-sm text-white/30 hover:text-blue-400 transition-colors group/link"
                    >
                      {s.link.label}
                      <span className="inline-block transition-transform group-hover/link:translate-x-0.5">→</span>
                    </Link>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Proof page preview ───────────────────────────────────────── */}
      <section
        id="proof-page"
        className={`py-20 md:py-28 px-6 md:px-12 lg:px-20 border-t ${rule} ${bg.elevated}`}
      >
        <div className="max-w-5xl">
          <Reveal>
            <p className={`${mono} text-blue-400/60 mb-4`}>The proof page</p>
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight leading-[1.05] text-[#f0ece6] max-w-md">
              Your work, verified.
            </h2>
            <p className="mt-4 text-sm text-white/45 max-w-md leading-relaxed">
              Every builder gets a living proof page. It updates as you ship.
            </p>
          </Reveal>

          <Reveal delay={100}>
            <div className="mt-12 max-w-xl">
              {/* The proof page card — left border accent = brand DNA */}
              <div className={`rounded-lg border ${border} ${bg.card} p-5 md:p-7 border-l-[3px] border-l-blue-500/40`}>
                {/* Identity */}
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-blue-500/15 border border-blue-500/20 flex items-center justify-center text-sm font-bold text-blue-400 shrink-0">
                    A
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#f0ece6]">Alex Chen</p>
                    <p className="text-xs text-white/40">Building a local food marketplace</p>
                  </div>
                </div>

                {/* Status line */}
                <div className="flex items-center gap-3 mt-3 font-mono text-[10px]">
                  <span className="text-blue-400/60">Spring 2026</span>
                  <span className="text-white/15">·</span>
                  <span className="text-white/30 uppercase tracking-wider">Builder</span>
                  <span className="text-white/15">·</span>
                  <span className="flex items-center gap-1 text-amber-500/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500/60" />
                    Active 2d ago
                  </span>
                </div>

                {/* Tags */}
                <div className="flex gap-1.5 mt-3">
                  {["react", "next.js", "stripe"].map((tag) => (
                    <span key={tag} className="font-mono text-[10px] text-blue-400/50 bg-blue-500/8 border border-blue-500/15 px-2 py-0.5 rounded">
                      {tag}
                    </span>
                  ))}
                </div>

                {/* Milestones */}
                <div className="mt-5 pt-4 border-t border-white/[0.05]">
                  <p className="font-mono text-[10px] text-white/25 uppercase tracking-wider mb-3">The journey</p>

                  <div className={`rounded border ${rule} ${bg.elevated} p-3 mb-2`}>
                    <p className="font-mono text-[10px] text-blue-400/40">
                      WEEK 1 <span className="text-white/20 ml-1">· Orientation</span>
                    </p>
                    <p className="text-xs text-white/50 mt-1.5 leading-relaxed">
                      <span className="text-white/30 font-mono text-[10px] uppercase mr-1.5">Shipped</span>
                      Validated problem with 12 user interviews. Chose food deserts in East Side.
                    </p>
                    <p className="text-xs text-white/50 mt-1 leading-relaxed">
                      <span className="text-white/30 font-mono text-[10px] uppercase mr-1.5">Learned</span>
                      Distribution &gt; features. Nobody cares about your app if they can&apos;t find it.
                    </p>
                  </div>

                  <div className={`rounded border ${rule} ${bg.elevated} p-3`}>
                    <p className="font-mono text-[10px] text-blue-400/40">
                      WEEK 3 <span className="text-white/20 ml-1">· Distribution</span>
                    </p>
                    <p className="text-xs text-white/50 mt-1.5 leading-relaxed">
                      <span className="text-white/30 font-mono text-[10px] uppercase mr-1.5">Shipped</span>
                      Landing page live, 8 signups from community board posts.
                    </p>
                    <p className="text-xs text-white/50 mt-1 leading-relaxed">
                      <span className="text-white/30 font-mono text-[10px] uppercase mr-1.5">Learned</span>
                      Physical flyers in laundromats outperformed Instagram ads 3:1.
                    </p>
                  </div>
                </div>

                {/* Opportunities */}
                <div className="mt-5 pt-4 border-t border-white/[0.05]">
                  <p className="font-mono text-[10px] text-white/25 uppercase tracking-wider mb-2">Matched</p>
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-2 text-xs text-white/50 border border-white/[0.06] rounded px-2.5 py-1.5">
                      43North Fellowship
                      <span className="font-mono text-[9px] text-amber-500/50 uppercase">grant</span>
                    </span>
                    <span className="inline-flex items-center gap-2 text-xs text-white/50 border border-white/[0.06] rounded px-2.5 py-1.5">
                      Tech Buffalo Mentorship
                      <span className="font-mono text-[9px] text-amber-500/50 uppercase">mentorship</span>
                    </span>
                  </div>
                </div>

                {/* URL */}
                <p className="mt-5 pt-3 border-t border-white/[0.04] font-mono text-[10px] text-white/15">
                  buffaloprojects.com/b/alex-chen
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Two tracks ───────────────────────────────────────────────── */}
      <section
        id="tracks"
        className={`py-20 md:py-28 border-t ${rule}`}
      >
        <div className="px-6 md:px-12 lg:px-20 max-w-5xl mb-10">
          <Reveal>
            <p className={`${mono} text-blue-400/60 mb-4`}>Two tracks</p>
          </Reveal>
        </div>
        {/* Cards break wider than content for asymmetric layout moment */}
        <div className="px-4 md:px-8 lg:px-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-6xl mx-auto">
            {tracks.map((t, i) => (
              <Reveal key={t.id} delay={i * 80}>
                <Link href={t.href} className="block group">
                  <div className={`relative h-full min-h-[280px] md:min-h-[340px] p-7 md:p-9 rounded-lg border ${border} ${bg.card} border-l-[3px] border-l-blue-500/30 group-hover:border-l-blue-400/60 group-hover:bg-[#1e1e24] transition-all duration-200 flex flex-col justify-between`}>
                    <div>
                      <p className="font-mono text-[10px] text-blue-400/50 uppercase tracking-wider">
                        {t.label}
                      </p>
                    </div>
                    <div>
                      <h3 className="text-2xl md:text-3xl font-bold text-[#f0ece6] tracking-tight leading-tight">
                        {t.heading}
                      </h3>
                      <p className="mt-3 text-sm text-white/45 leading-relaxed max-w-sm">
                        {t.body}
                      </p>
                      <p className="mt-4 font-mono text-xs text-blue-400/50">
                        {t.outcome} <span className="text-white/20 ml-1">→ Demo Day</span>
                      </p>
                    </div>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Cohort ───────────────────────────────────────────────────── */}
      <section
        id="cohort"
        className={`py-20 md:py-28 px-6 md:px-12 lg:px-20 border-t ${rule} ${bg.elevated}`}
      >
        <div className="max-w-5xl">
          <Reveal>
            <p className={`${mono} text-white/25 mb-4`}>Want more structure?</p>
            <h2 className="text-2xl md:text-4xl font-bold tracking-tight text-[#f0ece6] max-w-lg">
              Join a cohort for pods, mentors, and Demo Day.
            </h2>
            <p className="mt-4 text-sm text-white/45 max-w-lg leading-relaxed">
              Five weeks, a pod of builders alongside you, weekly sessions, and a
              Demo Day at the end. Same platform, more momentum.
            </p>
          </Reveal>

          {/* Timeline — horizontal with visible spine */}
          <Reveal delay={80}>
            <div className="mt-10 relative">
              <div className="absolute top-[11px] left-0 right-0 h-px bg-white/[0.08]" />
              <div className="flex justify-between max-w-xl">
                {["Orient", "Build", "Distribute", "Iterate", "Demo Day"].map(
                  (label, i) => (
                    <div key={label} className="flex flex-col items-center gap-2 relative">
                      <div className={`w-[23px] h-[23px] rounded-full border-2 ${i === 4 ? "border-amber-500/40 bg-amber-500/10" : "border-white/15 bg-[#111114]"} flex items-center justify-center`}>
                        {i === 4 && <div className="w-2 h-2 rounded-full bg-amber-500/50" />}
                      </div>
                      <span className="font-mono text-[10px] text-white/25 whitespace-nowrap">
                        {label}
                      </span>
                    </div>
                  ),
                )}
              </div>
            </div>
          </Reveal>

          <Reveal delay={160}>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link
                href="/program"
                className="group inline-flex items-center gap-2 text-sm font-medium text-[#111114] bg-[#f0ece6] px-6 py-3 rounded hover:bg-white transition-colors"
              >
                See the program
                <span className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
              </Link>
              <Link
                href="/apply"
                className="text-sm text-white/40 hover:text-white/65 transition-colors"
              >
                Apply now
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────────────── */}
      <section className={`border-t ${rule}`}>
        <div className="grid grid-cols-1 md:grid-cols-2 max-w-6xl mx-auto">
          <div className="flex items-center py-16 md:py-24 px-6 md:px-12 lg:px-16">
            <Reveal>
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1] text-[#f0ece6]">
                Spring 2026
                <br />
                <span className="text-white/40">starts April 7.</span>
              </h2>
            </Reveal>
          </div>
          <div className={`flex items-center py-16 md:py-24 px-6 md:px-12 lg:px-16 md:border-l ${rule}`}>
            <div className="max-w-md">
              <Reveal delay={60}>
                <p className="text-sm text-white/50 leading-relaxed">
                  Apply in 2 minutes. Get matched with a pod. Ship milestones
                  for 5 weeks. Walk away with a living proof page that keeps
                  working for you.
                </p>
                <p className="mt-3 font-mono text-xs text-amber-500/50">
                  Free · Open to everyone
                </p>
              </Reveal>
              <Reveal delay={120}>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link
                    href={isAuthenticated ? "/dashboard" : "/apply"}
                    className="group inline-flex items-center gap-2 text-sm font-medium text-[#111114] bg-[#f0ece6] px-7 py-3 rounded hover:bg-white transition-colors"
                  >
                    {isAuthenticated ? "Go to dashboard" : "Apply now — it's free"}
                    <span className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
                  </Link>
                  <Link
                    href="/builders"
                    className="text-sm text-white/45 hover:text-white/70 transition-colors"
                  >
                    Browse proof pages →
                  </Link>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ───────────────────────────────────────────────────── */}
      <footer className={`border-t ${rule} py-12 md:py-16 px-6 md:px-12 lg:px-20`}>
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-[1fr_auto_auto_auto] gap-8 md:gap-16">
          {/* Brand */}
          <div>
            <p className="font-mono text-sm text-white/30 tracking-wider">Buffalo Projects</p>
            <p className="mt-1 text-xs text-white/20">Buffalo, NY</p>
          </div>

          {/* Explore */}
          <div>
            <p className="font-mono text-[10px] text-white/15 uppercase tracking-wider mb-3">Explore</p>
            <div className="flex flex-col gap-2">
              <Link href="/program" className="text-xs text-white/35 hover:text-white/55 transition-colors">Program</Link>
              <Link href="/builders" className="text-xs text-white/35 hover:text-white/55 transition-colors">Builders</Link>
              <Link href="/opportunities" className="text-xs text-white/35 hover:text-white/55 transition-colors">Opportunities</Link>
            </div>
          </div>

          {/* Join */}
          <div>
            <p className="font-mono text-[10px] text-white/15 uppercase tracking-wider mb-3">Join</p>
            <div className="flex flex-col gap-2">
              <Link href="/apply" className="text-xs text-white/35 hover:text-white/55 transition-colors">Apply</Link>
              <Link href="/signin" className="text-xs text-white/35 hover:text-white/55 transition-colors">Sign in</Link>
              <a href="https://github.com/rhinehart514/Buffalo-Projects" target="_blank" rel="noopener noreferrer" className="text-xs text-white/35 hover:text-white/55 transition-colors">GitHub</a>
            </div>
          </div>

          {/* Community */}
          <div>
            <p className="font-mono text-[10px] text-white/15 uppercase tracking-wider mb-3">Community</p>
            <div className="flex flex-col gap-2">
              <Link href="/mentor" className="text-xs text-white/35 hover:text-white/55 transition-colors">Become a mentor</Link>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto mt-10 pt-6 border-t border-white/[0.04]">
          <p className="font-mono text-[10px] text-white/15">
            © 2026 Buffalo Projects · Built by builders, for builders.
          </p>
        </div>
      </footer>
    </div>
  );
}
