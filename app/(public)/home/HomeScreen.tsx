"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { useAuthStore } from "@/stores/authStore";

const accent = {
  text: "text-blue-400",
  textMuted: "text-blue-400/70",
  bg: "bg-blue-500",
  bgSubtle: "bg-blue-500/10",
  selection: "selection:bg-blue-400/20",
};
const S = "py-20 md:py-28 px-6 md:px-12 lg:px-20";

const layers = [
  {
    num: "01",
    title: "Build something real",
    desc: "Join a 5-week cohort. Pick your track — startup or operator. Ship milestones every week with your pod of 4-6 builders.",
    link: { label: "See the program", href: "/program" },
  },
  {
    num: "02",
    title: "Your proof page goes live",
    desc: "Everything you build becomes a living proof page at buffaloprojects.com/b/you. Shows your journey, your impact, your tech stack. Auto-updates from GitHub.",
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
    cols: "md:col-span-3",
    href: "/program#curriculum",
    letter: "B",
    trackLabel: "Builder Track",
    heading: "I have something I want to ship.",
    body: "An app, a product, a company. Validate your idea, build it in public, and pitch at Demo Day.",
    pill: "Idea \u2192 working product",
    meta: "Demo Day pitch",
  },
  {
    id: "operator",
    cols: "md:col-span-2",
    href: "/program#curriculum",
    letter: "O",
    trackLabel: "Operator Track",
    heading: "I want to build something that changes how I work.",
    body: "Automate a workflow, redesign a process, solve a problem your team actually has. Ship it and show the impact.",
    pill: "Problem \u2192 measurable impact",
    meta: "Demo Day showcase",
  },
];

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
      { threshold: 0.1 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [delay, prefersReducedMotion]);
  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out will-change-transform ${on ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"} ${className}`}
    >
      {children}
    </div>
  );
}

export function HomeScreen() {
  const [hovered, setHovered] = useState<string | null>(null);
  const { user, loading: authLoading } = useAuthStore();
  const isAuthenticated = !authLoading && !!user;

  return (
    <div
      className={`bg-[#09090b] text-white ${accent.selection} overflow-x-hidden`}
    >
      {/* Hero */}
      <section className="relative min-h-[100svh] flex flex-col justify-center pt-24 md:pt-28 pb-10 md:pb-16 px-6 md:px-12 lg:px-20">
        <Reveal>
          <p
            className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-4`}
          >
            Open builder community · Buffalo, NY
          </p>
        </Reveal>
        <Reveal delay={80}>
          <h1 className="text-[clamp(3.5rem,12vw,9rem)] font-bold leading-[0.85] tracking-tighter max-w-5xl">
            <span className="text-white">Buffalo</span>
            <br />
            <span className="relative">
              <span
                className="absolute inset-0 -inset-x-12 -inset-y-6 rounded-full opacity-40 blur-[80px] pointer-events-none"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(59,130,246,0.4) 0%, transparent 70%)",
                }}
              />
              <span className={`relative ${accent.text}`}>Projects</span>
            </span>
          </h1>
        </Reveal>
        <div className="mt-8 md:mt-10 flex flex-col md:flex-row md:items-end md:justify-between gap-6 max-w-6xl">
          <Reveal delay={160}>
            <p className="text-base md:text-lg text-white/65 max-w-md leading-relaxed">
              Build something real over 5 weeks. Get a living proof page that
              auto-updates from your actual work. Connect to opportunities in
              WNY.
            </p>
            <p className="mt-3 text-sm text-white/60">
              Spring 2026 cohort starts April 7. Free and open to everyone.
            </p>
          </Reveal>
          <Reveal delay={240}>
            <div className="flex flex-wrap items-center gap-4 shrink-0">
              {isAuthenticated ? (
                <>
                  <Link
                    href="/dashboard"
                    className={`group flex items-center gap-2 text-sm font-medium text-white ${accent.bg} px-6 py-3 rounded-full hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] transition-all`}
                  >
                    Go to dashboard
                    <span className="inline-block transition-transform group-hover:translate-x-0.5">
                      →
                    </span>
                  </Link>
                  <Link
                    href="/apply"
                    className="text-sm text-white/50 hover:text-white/80 transition-colors py-3"
                  >
                    Join the next cohort →
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/apply"
                    className={`group flex items-center gap-2 text-sm font-medium text-white ${accent.bg} px-6 py-3 rounded-full hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] transition-all`}
                  >
                    Apply for Cohort 1
                    <span className="inline-block transition-transform group-hover:translate-x-0.5">
                      →
                    </span>
                  </Link>
                  <Link
                    href="/builders"
                    className="text-sm text-white/50 hover:text-white/80 transition-colors py-3"
                  >
                    Browse builders
                  </Link>
                  <Link
                    href="/signin"
                    className="text-sm text-white/50 hover:text-white/65 transition-colors py-3"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Philosophy */}
      <section className={`${S} border-t border-white/[0.06] bg-white/[0.01]`}>
        <div className="max-w-2xl mx-auto text-center">
          <Reveal>
            <h2 className="text-3xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05] text-white">
              Show what
              <br />
              you ship.
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="mt-6 text-base md:text-lg leading-relaxed text-white/65">
              Your proof page is a living showcase of what you&apos;ve built. It
              auto-updates from GitHub, tracks if your site is live, and
              connects you to opportunities in the WNY ecosystem. No manual
              updates — you build, we prove.
            </p>
          </Reveal>
          <Reveal delay={180}>
            <p className="mt-4 text-base md:text-lg text-white/65 font-medium">
              For founders, operators, and anyone building something real.
            </p>
          </Reveal>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className={`${S} scroll-mt-16 border-t border-white/[0.06]`}
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <Reveal>
          <p
            className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-4`}
          >
            How it works
          </p>
          <p className="text-sm text-white/60 max-w-sm leading-relaxed mb-12 md:mb-16">
            Five weeks. One proof page. Opportunities that find you.
          </p>
        </Reveal>
        <div className="max-w-2xl">
          {layers.map((c, i) => (
            <Reveal key={c.num} delay={i * 80}>
              <div
                className={`group py-8 md:py-10 ${i < layers.length - 1 ? "border-b border-white/[0.06]" : ""}`}
              >
                <div className="flex items-baseline gap-5 md:gap-8">
                  <span className="font-mono text-xs text-white/40 shrink-0">
                    {c.num}
                  </span>
                  <div className="flex-1">
                    <h3 className="text-xl md:text-2xl font-semibold text-white group-hover:text-blue-400 transition-colors duration-300">
                      {c.title}
                    </h3>
                    <p className="mt-3 text-sm md:text-base text-white/65 leading-relaxed">
                      {c.desc}
                    </p>
                    <Link
                      href={c.link.href}
                      className="inline-flex items-center gap-2 mt-4 py-3 text-sm text-white/40 hover:text-blue-400 transition-colors group/link"
                    >
                      {c.link.label}
                      <span className="inline-block transition-transform group-hover/link:translate-x-0.5">
                        →
                      </span>
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Proof page preview */}
      <section
        id="proof-page"
        className={`${S} scroll-mt-16 border-t border-white/[0.06] relative`}
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        {/* Warm tint overlay */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: "rgba(59,130,246,0.02)" }}
        />

        <div className="relative">
          <Reveal>
            <p
              className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-4`}
            >
              The proof page
            </p>
            <h2 className="text-3xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05] text-white max-w-lg">
              Your work, verified.
            </h2>
            <p className="mt-4 text-sm md:text-base text-white/60 max-w-md leading-relaxed">
              Every builder gets a living proof page. It updates as you ship.
            </p>
          </Reveal>

          <Reveal delay={120}>
            <div className="mt-12 md:mt-16 flex justify-center">
              {/* Contained glow behind the card */}
              <div className="relative max-w-xl w-full">
                <div
                  className="absolute -inset-8 rounded-2xl pointer-events-none opacity-40 blur-3xl"
                  style={{
                    background:
                      "radial-gradient(ellipse at center, rgba(59,130,246,0.15) 0%, transparent 70%)",
                  }}
                />

                {/* The proof page card */}
                <div className="relative rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 md:p-8 border-l-2 border-l-blue-500/30">
                  {/* Identity row */}
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/15 border border-blue-500/20 text-sm font-bold text-blue-400 shrink-0">
                      A
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">
                        Alex Chen
                      </p>
                      <p className="text-xs text-white/50 mt-0.5">
                        Building a local food marketplace
                      </p>
                    </div>
                  </div>

                  {/* Badges + activity */}
                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    <span className="rounded-full border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 text-[10px] font-medium text-blue-400">
                      Spring 2026 · Cohort 1
                    </span>
                    <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] font-medium text-white/50 uppercase tracking-wider">
                      Builder
                    </span>
                    <span className="text-[10px] text-white/30">
                      Active 2d ago
                    </span>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {["react", "next.js", "stripe"].map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-blue-500/10 border border-blue-500/20 px-2.5 py-0.5 text-[10px] text-blue-400"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Journey section */}
                  <div className="mt-6">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-white/40 mb-3">
                      The journey
                    </p>

                    {/* Milestone 1 */}
                    <div className="rounded-lg border border-white/[0.06] bg-white/[0.01] p-3 mb-2">
                      <p className="text-[10px] font-mono text-blue-400/50 uppercase">
                        Week 1
                        <span className="text-white/30 normal-case ml-2">
                          · Orientation + Problem Selection
                        </span>
                      </p>
                      <div className="mt-2">
                        <p className="text-[10px] text-white/50 uppercase">
                          Shipped
                        </p>
                        <p className="text-xs text-white/60 leading-relaxed">
                          Validated problem with 12 user interviews. Chose food
                          deserts in East Side.
                        </p>
                      </div>
                      <div className="mt-1.5">
                        <p className="text-[10px] text-white/50 uppercase">
                          Learned
                        </p>
                        <p className="text-xs text-white/60 leading-relaxed">
                          Distribution &gt; features. Nobody cares about your
                          app if they can&apos;t find it.
                        </p>
                      </div>
                    </div>

                    {/* Milestone 2 */}
                    <div className="rounded-lg border border-white/[0.06] bg-white/[0.01] p-3">
                      <p className="text-[10px] font-mono text-blue-400/50 uppercase">
                        Week 3
                        <span className="text-white/30 normal-case ml-2">
                          · Distribution + First Users
                        </span>
                      </p>
                      <div className="mt-2">
                        <p className="text-[10px] text-white/50 uppercase">
                          Shipped
                        </p>
                        <p className="text-xs text-white/60 leading-relaxed">
                          Landing page live, 8 signups from community board
                          posts.
                        </p>
                      </div>
                      <div className="mt-1.5">
                        <p className="text-[10px] text-white/50 uppercase">
                          Learned
                        </p>
                        <p className="text-xs text-white/60 leading-relaxed">
                          Physical flyers in laundromats outperformed Instagram
                          ads 3:1.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Matched opportunities */}
                  <div className="mt-6">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-white/40 mb-3">
                      Matched opportunities
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.01] px-3 py-2 text-xs text-white/70">
                        43North Fellowship
                        <span className="rounded-full border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 text-[10px] text-blue-400">
                          grant
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.01] px-3 py-2 text-xs text-white/70">
                        Tech Buffalo Mentorship
                        <span className="rounded-full border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 text-[10px] text-blue-400">
                          mentorship
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Footer URL */}
                  <div className="mt-6 pt-4 border-t border-white/[0.06]">
                    <p className="text-[10px] font-mono text-white/25">
                      buffaloprojects.com/b/alex-chen
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Tracks */}
      <section
        id="tracks"
        className={`${S} scroll-mt-16 border-t border-white/[0.06] bg-white/[0.01]`}
      >
        <Reveal>
          <p
            className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-8 md:mb-12`}
          >
            Two tracks
          </p>
        </Reveal>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 md:gap-4">
          {tracks.map((t, idx) => (
            <Reveal key={t.id} delay={idx * 80 + 80} className={t.cols}>
              <Link
                href={t.href}
                className="block h-full"
                onMouseEnter={() => setHovered(t.id)}
                onMouseLeave={() => setHovered(null)}
              >
                <div
                  className={`relative h-full min-h-[300px] md:min-h-[420px] p-8 md:p-10 rounded-xl border transition-all duration-400 flex flex-col justify-between ${
                    hovered === t.id
                      ? "border-blue-500/30 bg-blue-500/[0.04] -translate-y-1 shadow-lg shadow-blue-500/5"
                      : hovered && hovered !== t.id
                        ? "border-white/[0.03] bg-transparent"
                        : "border-white/[0.08] bg-white/[0.02]"
                  }`}
                >
                  <div className="absolute top-6 right-8">
                    <span className="text-[7rem] md:text-[10rem] font-black leading-none text-white/[0.03] select-none">
                      {t.letter}
                    </span>
                  </div>
                  <div>
                    <span
                      className={`inline-block text-xs font-mono ${accent.textMuted} mb-2`}
                    >
                      {t.trackLabel}
                    </span>
                  </div>
                  <div className="relative z-10">
                    <h3 className="text-2xl md:text-3xl font-bold text-white">
                      {t.heading}
                    </h3>
                    <p className="mt-3 text-sm md:text-base text-white/65 max-w-sm">
                      {t.body}
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <span
                        className={`text-xs font-mono px-3 py-1 rounded-full ${accent.bgSubtle} ${accent.text}`}
                      >
                        {t.pill}
                      </span>
                      <span className="text-xs text-white/40">{t.meta}</span>
                    </div>
                  </div>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* The cohort */}
      <section
        id="cohort"
        className={`${S} scroll-mt-16 border-t border-white/[0.06]`}
      >
        <Reveal>
          <p
            className={`font-mono text-xs tracking-[0.3em] uppercase ${accent.textMuted} mb-4`}
          >
            Want more structure?
          </p>
          <h2 className="text-2xl md:text-4xl font-bold tracking-tight text-white max-w-lg">
            Join a cohort for pods, mentors, and Demo Day.
          </h2>
          <p className="mt-4 text-sm md:text-base text-white/60 max-w-lg leading-relaxed">
            Five weeks, a pod of builders alongside you, weekly sessions, and a
            Demo Day at the end. Same platform, more momentum.
          </p>
        </Reveal>
        <Reveal delay={100}>
          <div className="mt-8 flex items-center gap-0 max-w-xl">
            {["Orient", "Build", "Distribute", "Iterate", "Demo Day"].map(
              (label, i) => (
                <div
                  key={label}
                  className="flex items-center flex-1 last:flex-none"
                >
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-5 h-5 md:w-6 md:h-6 rounded-full border-2 border-white/20 bg-transparent shrink-0" />
                    <span className="text-[10px] md:text-xs font-mono whitespace-nowrap text-white/30">
                      {label}
                    </span>
                  </div>
                  {i < 4 && (
                    <div className="flex-1 h-0.5 mx-1 bg-white/[0.08]" />
                  )}
                </div>
              ),
            )}
          </div>
        </Reveal>
        <Reveal delay={180}>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href="/program"
              className={`inline-flex items-center gap-2 text-sm font-medium text-white ${accent.bg} px-6 py-3 rounded-full hover:brightness-110 transition-all group`}
            >
              See the program
              <span className="inline-block transition-transform group-hover:translate-x-0.5">
                →
              </span>
            </Link>
            <Link
              href="/apply"
              className="text-sm text-white/50 hover:text-white/80 transition-colors py-3"
            >
              Apply now
            </Link>
          </div>
        </Reveal>
      </section>

      {/* CTA */}
      <section className="relative border-t border-white/[0.06] bg-white/[0.01] overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse at 30% 50%, rgba(59,130,246,0.06) 0%, transparent 60%)",
          }}
        />
        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className={`flex items-center ${S}`}>
            <Reveal>
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1] text-white">
                Spring 2026
                <br />
                starts April 7.
              </h2>
            </Reveal>
          </div>
          <div
            className={`flex items-center ${S} md:border-l border-white/[0.06]`}
          >
            <div className="max-w-md">
              <Reveal delay={80}>
                <p className="text-base text-white/65 leading-relaxed">
                  Apply in 2 minutes. Get matched with a pod. Ship milestones
                  for 5 weeks. Walk away with a living proof page that keeps
                  working for you. Free, open to everyone.
                </p>
              </Reveal>
              <Reveal delay={160}>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link
                    href={isAuthenticated ? "/dashboard" : "/apply"}
                    className={`inline-flex items-center gap-2 text-sm font-medium text-white ${accent.bg} px-7 py-3 rounded-full hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] transition-all group`}
                  >
                    {isAuthenticated
                      ? "Go to dashboard"
                      : "Apply now — it's free"}
                    <span className="inline-block transition-transform group-hover:translate-x-0.5">
                      →
                    </span>
                  </Link>
                  <Link
                    href="/builders"
                    className="text-sm text-white/65 hover:text-white transition-colors py-3"
                  >
                    Browse proof pages →
                  </Link>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] py-10 md:py-12 px-6 md:px-12 lg:px-20">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <p className="text-sm font-medium text-white/40">
              Buffalo Projects
            </p>
            <p className="mt-1 text-xs text-white/40">Buffalo, NY</p>
          </div>
          <div className="flex flex-col items-start md:items-end gap-3">
            <p className="text-xs text-white/25 italic">
              Built by builders, for builders.
            </p>
            <div className="flex flex-wrap gap-x-6 text-xs text-white/40">
              <Link
                href="/builders"
                className="hover:text-white/50 transition-colors py-3.5"
              >
                Builders
              </Link>
              <Link
                href="/opportunities"
                className="hover:text-white/50 transition-colors py-3.5"
              >
                Opportunities
              </Link>
              <Link
                href="/program"
                className="hover:text-white/50 transition-colors py-3.5"
              >
                Program
              </Link>
              {isAuthenticated ? (
                <Link
                  href="/dashboard"
                  className="hover:text-white/50 transition-colors py-3.5"
                >
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    href="/apply"
                    className="hover:text-white/50 transition-colors py-3.5"
                  >
                    Apply
                  </Link>
                  <Link
                    href="/signin"
                    className="hover:text-white/50 transition-colors py-3.5"
                  >
                    Sign in
                  </Link>
                </>
              )}
              <a
                href="https://github.com/rhinehart514/Buffalo-Projects"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white/50 transition-colors py-3.5 min-w-[44px] inline-block"
              >
                GitHub
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
