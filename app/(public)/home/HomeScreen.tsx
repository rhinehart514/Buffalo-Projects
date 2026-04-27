"use client";

import { Crosshair, FolderOpen, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useAuthStore } from "@/stores/authStore";

export interface BuilderShowcaseData {
  name: string;
  handle: string;
  oneLiner?: string;
  avatarUrl?: string;
  languages?: Record<string, number>;
  projects: { name: string; meta: string }[];
  vouches: { text: string; author: string }[];
}

export interface ProofStat {
  value: string;
  label: string;
}

export interface FeaturedBuilder {
  name: string;
  handle: string;
  trackTag: string;
  imageUrl?: string;
}

export interface CohortDeadline {
  daysRemaining: number;
}

interface HomeScreenProps {
  showcase?: BuilderShowcaseData;
  proofStats?: ProofStat[];
  featuredBuilders?: FeaturedBuilder[];
  cohortDeadline?: CohortDeadline;
  /** Compressed alt-landing for /home: hero + 3-up value + footer only. */
  variant?: "landing" | "compressed";
}

const LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Go: "#00ADD8",
  Rust: "#dea584",
  Shell: "#89e051",
};

// NOTE(scope): Spec calls for a per-page transparent → glass scroll header.
// The shared `PublicNav` in app/(public)/layout.tsx handles the public top bar
// for all (public) routes; replacing it is shared-shell work outside this
// agent's scope. TODO(spec): wire scroll-glass behavior into PublicNav.

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Hero
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function Hero({
  primaryHref,
  showcase,
}: {
  primaryHref: string;
  showcase?: BuilderShowcaseData;
}) {
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!heroRef.current) {
      return;
    }
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReducedMotion) {
      return;
    }
    const el = heroRef.current;
    el.classList.add("animate-in", "fade-in", "duration-700");
  }, []);

  const featuredHref = showcase
    ? `/b/${showcase.handle}`
    : "/b/jacob-rhinehart";

  return (
    <section
      ref={heroRef}
      className="relative flex min-h-screen items-center overflow-hidden bg-[#0A0D14] px-5 md:px-8"
    >
      {/* Ambient blue glow center-right */}
      <div
        aria-hidden
        className="pointer-events-none absolute right-[-10%] top-1/2 h-[600px] w-[600px] -translate-y-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(59,130,246,0.09) 0%, transparent 70%)",
          opacity: 0.4,
        }}
      />

      <div className="relative mx-auto grid w-full max-w-[1200px] grid-cols-1 items-center gap-12 py-20 lg:grid-cols-2 lg:gap-16">
        {/* Copy */}
        <div className="max-w-[560px]">
          <p
            className="font-display text-[11px] font-bold uppercase text-[#5C6078]"
            style={{ letterSpacing: "1px" }}
          >
            PROOF OF WORK FOR BUILDERS
          </p>
          <h1
            className="mt-4 font-display text-[clamp(2.25rem,6vw,3rem)] font-bold text-[#EAEDF3]"
            style={{ lineHeight: 1.1 }}
          >
            Your work is the resume. Everything else is theater.
          </h1>
          <p className="mt-4 font-body text-[16px] text-[#8B8FA5]">
            Add what you&apos;ve built — repos, live sites, designs, client
            work, side projects. Your page updates as you ship.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={primaryHref}
              aria-label="Add your first project"
              className="inline-flex h-10 items-center rounded-[12px] bg-[#EAEDF3] px-5 text-[14px] font-semibold text-[#0A0D14] shadow-[0_2px_12px_rgba(59,130,246,0.08)] transition-all hover:bg-white"
            >
              Add your project
            </Link>
            <Link
              href={featuredHref}
              className="inline-flex h-10 items-center rounded-[12px] border border-[rgba(255,255,255,0.04)] px-4 text-[14px] font-medium text-[#8B8FA5] transition-colors hover:bg-[rgba(255,255,255,0.02)] hover:text-[#EAEDF3]"
            >
              See a project page
            </Link>
          </div>
          <p className="mt-4 font-body text-[12px] text-[#5C6078]">
            Free. Always. No waitlist.
          </p>
        </div>

        {/* Mock */}
        <div className="relative">
          {showcase ? (
            <ShowcaseMock data={showcase} />
          ) : (
            <div
              className="rounded-[20px] border border-[rgba(255,255,255,0.063)] bg-[rgba(255,255,255,0.024)] p-12 text-center backdrop-blur-[56px]"
              style={{
                boxShadow:
                  "0 32px 80px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.03)",
              }}
            >
              <p className="text-[14px] text-[#8B8FA5]">Preview unavailable.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Showcase Mock — accent glass framed builder preview
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function ShowcaseMock({ data }: { data: BuilderShowcaseData }) {
  const topLanguages = data.languages
    ? Object.entries(data.languages)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 4)
    : [];

  return (
    <Link
      href={`/b/${data.handle}`}
      className="group block lg:rotate-[-1deg]"
      style={{ transformOrigin: "center" }}
    >
      <div
        className="relative overflow-hidden rounded-[20px] border border-[rgba(59,130,246,0.094)] bg-[rgba(255,255,255,0.04)] backdrop-blur-[56px] transition-transform duration-300 group-hover:rotate-0"
        style={{
          boxShadow:
            "0 32px 80px rgba(0,0,0,0.4), inset 0 1px 0 rgba(59,130,246,0.06)",
        }}
      >
        {/* Browser chrome */}
        <div className="border-b border-[rgba(255,255,255,0.04)] bg-[rgba(255,255,255,0.01)] px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-[rgba(255,255,255,0.1)]" />
              <div className="h-2.5 w-2.5 rounded-full bg-[rgba(255,255,255,0.1)]" />
              <div className="h-2.5 w-2.5 rounded-full bg-[rgba(255,255,255,0.1)]" />
            </div>
            <div className="ml-3 flex-1 rounded-md bg-[rgba(255,255,255,0.03)] px-3 py-1.5">
              <span className="font-mono text-[11px] text-[#5C6078]">
                buffaloprojects.com/b/
                <span className="text-[#8B8FA5]">{data.handle}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-start gap-4">
            {data.avatarUrl ? (
              <div
                className="h-14 w-14 shrink-0 rounded-full bg-cover bg-center ring-2 ring-[rgba(255,255,255,0.06)]"
                style={{ backgroundImage: `url(${data.avatarUrl})` }}
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[rgba(255,255,255,0.04)] ring-2 ring-[rgba(255,255,255,0.06)]">
                <span className="font-display text-lg font-semibold text-[#8B8FA5]">
                  {data.name.charAt(0)}
                </span>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-[18px] font-semibold tracking-tight text-[#EAEDF3]">
                {data.name}
              </h3>
              {data.oneLiner && (
                <p className="mt-1 text-[13px] text-[#8B8FA5]">
                  {data.oneLiner}
                </p>
              )}
            </div>
          </div>

          {topLanguages.length > 0 && (
            <div className="mt-5">
              <div className="flex h-1 overflow-hidden rounded-full bg-[rgba(255,255,255,0.04)]">
                {topLanguages.map(([lang, pct]) => (
                  <div
                    key={lang}
                    style={{
                      width: `${pct}%`,
                      backgroundColor: LANG_COLORS[lang] ?? "#6366f1",
                    }}
                  />
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-3">
                {topLanguages.map(([lang, pct]) => (
                  <span
                    key={lang}
                    className="flex items-center text-[11px] text-[#5C6078]"
                  >
                    <span
                      className="mr-1.5 inline-block h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: LANG_COLORS[lang] ?? "#6366f1",
                      }}
                    />
                    {lang}{" "}
                    <span className="ml-1 text-[#5C6078]/70">
                      {Math.round(pct)}%
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {data.projects.map((project) => (
              <div
                key={project.name}
                className="rounded-[14px] border border-[rgba(255,255,255,0.032)] bg-[rgba(255,255,255,0.02)] p-3.5"
              >
                <span className="font-mono text-[13px] text-[#EAEDF3]">
                  {project.name}
                </span>
                {project.meta && (
                  <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-[#5C6078]">
                    {project.meta}
                  </p>
                )}
              </div>
            ))}
          </div>

          {data.vouches.length > 0 && (
            <div className="mt-5">
              {data.vouches.slice(0, 1).map((vouch, i) => (
                <div
                  key={i}
                  className="rounded-[14px] border border-[rgba(255,255,255,0.032)] bg-[rgba(255,255,255,0.02)] p-4"
                >
                  <p className="text-[13px] leading-relaxed text-[#8B8FA5]">
                    &ldquo;{vouch.text}&rdquo;
                  </p>
                  <p className="mt-3 text-[11px] font-medium text-[#5C6078]">
                    {vouch.author}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Block 2 — Proof Strip (only render if any stat ≥ 100)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function ProofStrip({ stats }: { stats: ProofStat[] }) {
  const eligible = stats.filter((s) => {
    const n = parseInt(s.value.replace(/[^0-9]/g, ""), 10);
    return Number.isFinite(n) && n >= 100;
  });
  if (eligible.length === 0) {
    return null;
  }

  return (
    <section className="relative px-5 py-16 md:px-8">
      <div
        className="mx-auto grid max-w-[720px] grid-cols-1 gap-6 rounded-[20px] border border-[rgba(255,255,255,0.094)] bg-[rgba(255,255,255,0.05)] p-6 backdrop-blur-[56px] sm:grid-cols-3"
        style={{
          boxShadow:
            "0 8px 40px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.04)",
        }}
      >
        {eligible.map((stat) => (
          <div key={stat.label} className="text-center sm:text-left">
            <div className="font-display text-[36px] font-bold leading-none text-[#EAEDF3]">
              {stat.value}
            </div>
            <div className="mt-2 text-[13px] font-medium text-[#8B8FA5]">
              {stat.label}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Block 3 — Three-Up Value
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface ValueCard {
  Icon: LucideIcon;
  title: string;
  body: string;
}

const VALUE_CARDS: ValueCard[] = [
  {
    Icon: FolderOpen,
    title: "Any work counts",
    body: "Repos, live sites, Figma files, client projects, research — if you built it, it belongs here. Your page updates as you ship.",
  },
  {
    Icon: Users,
    title: "Your work gets witnessed",
    body: "Vouches come from people who saw you build, not strangers endorsing skills they've never seen. Structured. Attributed. Permanent.",
  },
  {
    Icon: Crosshair,
    title: "Be found for what you build",
    body: "Opportunities matched to your actual skills, not your job title. Recruiters, mentors, and collaborators find you through the work.",
  },
];

function ThreeUpValue({ withLabel = true }: { withLabel?: boolean }) {
  return (
    <section className="relative px-5 py-20 md:px-8">
      <div className="mx-auto max-w-[1200px]">
        {withLabel && (
          <h2
            className="font-display text-[11px] font-bold uppercase text-[#5C6078]"
            style={{ letterSpacing: "1px" }}
          >
            WHY IT WORKS
          </h2>
        )}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          {VALUE_CARDS.map(({ Icon, title, body }) => (
            <div
              key={title}
              className="rounded-[20px] border border-[rgba(255,255,255,0.063)] bg-[rgba(255,255,255,0.024)] p-6 backdrop-blur-[56px]"
              style={{
                boxShadow:
                  "0 8px 40px rgba(0,0,0,0.1), inset 0 1px 0 rgba(255,255,255,0.03)",
              }}
            >
              <Icon
                size={24}
                strokeWidth={1.5}
                className="text-[#3B82F6]"
                aria-hidden
              />
              <h3 className="mt-5 font-display text-[18px] font-semibold text-[#EAEDF3]">
                {title}
              </h3>
              <p className="mt-2 font-body text-[13px] leading-relaxed text-[#8B8FA5]">
                {body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Block 4 — How It Works
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const STEPS = [
  {
    n: "STEP 01",
    title: "Sign up",
    body: "One click with LinkedIn or email. No waitlist, no application.",
  },
  {
    n: "STEP 02",
    title: "Add your first project",
    body: "Paste a link, describe what you built, or connect a source. Any evidence of work counts.",
  },
  {
    n: "STEP 03",
    title: "Log your work",
    body: "Add milestones, evidence links, and what you shipped each week.",
  },
  {
    n: "STEP 04",
    title: "Send your link",
    body: "Share buffaloprojects.com/b/[handle] instead of a resume.",
  },
];

function HowItWorks() {
  return (
    <section className="relative px-5 py-20 md:px-8">
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-3 md:grid-cols-4">
        {STEPS.map((step) => (
          <div
            key={step.n}
            className="rounded-[14px] border border-[rgba(255,255,255,0.032)] bg-[rgba(255,255,255,0.02)] p-4 backdrop-blur-[56px]"
          >
            <div
              className="font-display text-[11px] font-bold uppercase text-[#5C6078]"
              style={{ letterSpacing: "1px" }}
            >
              {step.n}
            </div>
            <div className="mt-2 font-display text-[14px] font-semibold text-[#EAEDF3]">
              {step.title}
            </div>
            <p className="mt-1 font-body text-[13px] leading-relaxed text-[#8B8FA5]">
              {step.body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Block 5 — Featured Project Pages
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function FeaturedBuilders({ builders }: { builders: FeaturedBuilder[] }) {
  if (builders.length === 0) {
    return null;
  }
  return (
    <section className="relative px-5 py-20 md:px-8">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-1/2 h-[700px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(99,102,241,0.06) 0%, transparent 70%)",
            opacity: 0.35,
          }}
        />
      </div>
      <div className="relative mx-auto max-w-[1200px]">
        <div className="mb-6 flex items-end justify-between">
          <h2
            className="font-display text-[11px] font-bold uppercase text-[#5C6078]"
            style={{ letterSpacing: "1px" }}
          >
            FEATURED BUILDERS
          </h2>
          <Link
            href="/opportunities"
            className="text-[13px] font-medium text-[#3B82F6]/75 transition-colors hover:text-[#3B82F6]"
          >
            See all builders
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {builders.slice(0, 3).map((b) => (
            <Link
              key={b.handle}
              href={`/b/${b.handle}`}
              aria-label={`View ${b.name}'s project page`}
              className="group relative block overflow-hidden rounded-[20px] border border-[rgba(59,130,246,0.094)] bg-[rgba(255,255,255,0.04)] backdrop-blur-[56px] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(0,0,0,0.3)]"
              style={{ aspectRatio: "3 / 4" }}
            >
              {b.imageUrl && (
                <div
                  className="absolute inset-0 bg-cover bg-center"
                  style={{ backgroundImage: `url(${b.imageUrl})` }}
                />
              )}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(to top, rgba(10,13,20,0.9) 0%, transparent 60%)",
                }}
              />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <div className="font-display text-[16px] font-semibold text-[#EAEDF3]">
                  {b.name}
                </div>
                <div className="mt-1 text-[13px] text-[#8B8FA5]">
                  {b.trackTag}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Block 6 — Cohort Callout
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function CohortCallout({ deadline }: { deadline?: CohortDeadline }) {
  return (
    <section className="relative px-5 py-12 md:px-8">
      <div
        className="mx-auto flex max-w-[1200px] flex-col items-start gap-4 rounded-[20px] border border-[rgba(59,130,246,0.094)] bg-[rgba(255,255,255,0.04)] p-6 backdrop-blur-[56px] sm:flex-row sm:items-center sm:justify-between"
        style={{
          boxShadow:
            "0 8px 40px rgba(59,130,246,0.05), inset 0 1px 0 rgba(59,130,246,0.06)",
        }}
      >
        <div className="max-w-[640px]">
          <h2 className="font-display text-[18px] font-semibold text-[#EAEDF3]">
            Solo builders get a project page. Cohort builders get a career.
          </h2>
          <p className="mt-2 font-body text-[13px] text-[#8B8FA5]">
            5 weeks. Small pods. Ship something real. Starting in WNY, open
            everywhere.
          </p>
          {deadline && deadline.daysRemaining > 0 && (
            <span className="mt-3 inline-flex items-center rounded-full border border-[rgba(245,158,11,0.2)] bg-[rgba(245,158,11,0.08)] px-2.5 py-1 text-[12px] font-medium text-[#F59E0B]">
              Cohort closes in {deadline.daysRemaining} days
            </span>
          )}
        </div>
        <Link
          href="/join"
          className="inline-flex h-10 w-full items-center justify-center rounded-[12px] bg-[#EAEDF3] px-5 text-[14px] font-semibold text-[#0A0D14] shadow-[0_2px_12px_rgba(59,130,246,0.08)] transition-colors hover:bg-white sm:w-auto"
        >
          Join the cohort
        </Link>
      </div>
    </section>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Footer
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function PublicFooter({ minimal = false }: { minimal?: boolean }) {
  return (
    <footer className="relative mt-auto px-5 pb-10 pt-6 md:px-8">
      <div className="mx-auto max-w-[1200px]">
        <div
          className="border-t pt-8"
          style={{ borderColor: "rgba(255,255,255,0.032)" }}
        >
          {minimal ? (
            <div className="flex items-center justify-between text-[12px] text-[#5C6078]">
              <span className="font-display font-medium text-[#EAEDF3]">
                Buffalo Projects
              </span>
              <div className="flex items-center gap-5">
                <Link
                  href="/legal/privacy"
                  className="transition-colors hover:text-[#8B8FA5]"
                >
                  Privacy
                </Link>
                <Link
                  href="/legal/terms"
                  className="transition-colors hover:text-[#8B8FA5]"
                >
                  Terms
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-8 text-[12px] text-[#5C6078] sm:grid-cols-3">
                <div>
                  <div className="mb-3 font-display text-[11px] font-bold uppercase tracking-[1px] text-[#5C6078]">
                    Product
                  </div>
                  <ul className="space-y-2">
                    <li>
                      <Link
                        href="/opportunities"
                        className="transition-colors hover:text-[#8B8FA5]"
                      >
                        Opportunities
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/join"
                        className="transition-colors hover:text-[#8B8FA5]"
                      >
                        Cohort
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/signup"
                        className="transition-colors hover:text-[#8B8FA5]"
                      >
                        Start for free
                      </Link>
                    </li>
                  </ul>
                </div>
                <div>
                  <div className="mb-3 font-display text-[11px] font-bold uppercase tracking-[1px] text-[#5C6078]">
                    Legal
                  </div>
                  <ul className="space-y-2">
                    <li>
                      <Link
                        href="/legal/privacy"
                        className="transition-colors hover:text-[#8B8FA5]"
                      >
                        Privacy
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/legal/terms"
                        className="transition-colors hover:text-[#8B8FA5]"
                      >
                        Terms
                      </Link>
                    </li>
                  </ul>
                </div>
                <div>
                  <div className="mb-3 font-display text-[11px] font-bold uppercase tracking-[1px] text-[#5C6078]">
                    Contact
                  </div>
                  <ul className="space-y-2">
                    <li>
                      <a
                        href="mailto:hi@buffaloprojects.com"
                        className="transition-colors hover:text-[#8B8FA5]"
                      >
                        hi@buffaloprojects.com
                      </a>
                    </li>
                  </ul>
                </div>
              </div>
              <div className="mt-8 flex items-center justify-between text-[12px] text-[#5C6078]">
                <span className="font-display font-medium text-[#EAEDF3]">
                  Buffalo Projects
                </span>
                <span>Free. Open-source. Always.</span>
              </div>
            </>
          )}
        </div>
      </div>
    </footer>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HomeScreen — composes blocks based on variant
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function HomeScreen({
  showcase,
  proofStats = [],
  featuredBuilders = [],
  cohortDeadline,
  variant = "landing",
}: HomeScreenProps) {
  const { user, loading } = useAuthStore();
  const router = useRouter();
  const isAuthenticated = !loading && !!user;

  // Prefetch dashboard for authenticated visitors landing on the page
  useEffect(() => {
    if (isAuthenticated) {
      router.prefetch("/dashboard");
    }
  }, [isAuthenticated, router]);

  if (loading) {
    return <div className="min-h-screen bg-[#0A0D14]" />;
  }

  const primaryHref = isAuthenticated ? "/dashboard" : "/signup";

  if (variant === "compressed") {
    return (
      <div className="relative flex min-h-screen flex-col bg-[#0A0D14] text-[#EAEDF3]">
        <Hero primaryHref={primaryHref} showcase={showcase} />
        <ThreeUpValue withLabel={false} />
        <PublicFooter minimal />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-[#0A0D14] text-[#EAEDF3]">
      <Hero primaryHref={primaryHref} showcase={showcase} />
      <ProofStrip stats={proofStats} />
      <ThreeUpValue />
      <HowItWorks />
      <FeaturedBuilders builders={featuredBuilders} />
      <CohortCallout deadline={cohortDeadline} />
      <PublicFooter />
    </div>
  );
}
