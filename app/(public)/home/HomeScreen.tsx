"use client";

import { m } from "framer-motion";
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

interface ProofStat {
  value: string;
  label: string;
}

interface FeaturedBuilder {
  name: string;
  handle: string;
  trackTag: string;
  imageUrl?: string;
  projectCount?: number;
  skill?: string;
}

interface CohortDeadline {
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
            className="font-display text-[11px] font-bold uppercase text-[#8B8FA5]"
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
              aria-label="Start your project page"
              className="inline-flex h-10 items-center rounded-[12px] bg-[#EAEDF3] px-5 text-[14px] font-semibold text-[#0A0D14] shadow-[0_2px_12px_rgba(59,130,246,0.08)] transition-all hover:bg-white"
            >
              Start your project page
            </Link>
            <Link
              href={featuredHref}
              className="inline-flex h-10 items-center rounded-[12px] border border-[rgba(255,255,255,0.04)] px-4 text-[14px] font-medium text-[#8B8FA5] transition-colors hover:bg-[rgba(255,255,255,0.02)] hover:text-[#EAEDF3]"
            >
              See a project page
            </Link>
          </div>
          <p className="mt-4 font-body text-[12px] text-[#8B8FA5]">
            Free. Always. No waitlist.
          </p>
        </div>

        {/* Mock */}
        <div className="relative">
          {showcase ? (
            <ShowcaseMock data={showcase} />
          ) : (
            <div
              className="overflow-hidden rounded-[20px] border border-[rgba(255,255,255,0.063)] bg-[rgba(255,255,255,0.024)] backdrop-blur-[56px]"
              style={{
                boxShadow:
                  "0 32px 80px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.03)",
              }}
            >
              {/* Skeleton browser chrome */}
              <div className="border-b border-[rgba(255,255,255,0.04)] bg-[rgba(255,255,255,0.01)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <div className="h-2.5 w-2.5 rounded-full bg-[rgba(255,255,255,0.1)]" />
                    <div className="h-2.5 w-2.5 rounded-full bg-[rgba(255,255,255,0.1)]" />
                    <div className="h-2.5 w-2.5 rounded-full bg-[rgba(255,255,255,0.1)]" />
                  </div>
                  <div className="ml-3 h-5 flex-1 rounded-md bg-[rgba(255,255,255,0.03)]" />
                </div>
              </div>
              {/* Skeleton content */}
              <div className="p-5 space-y-4">
                <div className="flex items-start gap-4">
                  <div className="h-14 w-14 rounded-full bg-[rgba(255,255,255,0.04)] animate-pulse" />
                  <div className="flex-1 space-y-2">
                    <div className="h-5 w-32 rounded bg-[rgba(255,255,255,0.06)] animate-pulse" />
                    <div className="h-4 w-48 rounded bg-[rgba(255,255,255,0.04)] animate-pulse" />
                  </div>
                </div>
                <div className="h-1 w-full rounded-full bg-[rgba(255,255,255,0.04)]" />
                <div className="grid grid-cols-2 gap-3">
                  <div className="h-20 rounded-[14px] bg-[rgba(255,255,255,0.02)] animate-pulse" />
                  <div className="h-20 rounded-[14px] bg-[rgba(255,255,255,0.02)] animate-pulse" />
                </div>
              </div>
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
    <m.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94], delay: 0.2 }}
    >
      <Link
        href={`/b/${data.handle}`}
        className="group block lg:rotate-[-1deg]"
        style={{ transformOrigin: "center" }}
      >
        {/* Floating badge */}
        <div className="mb-3 flex justify-end">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(59,130,246,0.2)] bg-[rgba(59,130,246,0.1)] px-2.5 py-1 text-[11px] font-medium text-[#3B82F6]">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#3B82F6] opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#3B82F6]" />
            </span>
            Live preview
          </span>
        </div>
        <div
          className="relative overflow-hidden rounded-[20px] border border-[rgba(59,130,246,0.2)] bg-[rgba(255,255,255,0.04)] backdrop-blur-[56px] transition-transform duration-300 group-hover:rotate-0"
          style={{
            boxShadow:
              "0 0 80px rgba(59,130,246,0.15), 0 32px 80px rgba(0,0,0,0.4), inset 0 1px 0 rgba(59,130,246,0.08)",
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
                <span className="font-mono text-[11px] text-[#8B8FA5]">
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
                <div className="font-display text-[18px] font-semibold tracking-tight text-[#EAEDF3]">
                  {data.name}
                </div>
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
                      className="flex items-center text-[11px] text-[#8B8FA5]"
                    >
                      <span
                        className="mr-1.5 inline-block h-2 w-2 rounded-full"
                        style={{
                          backgroundColor: LANG_COLORS[lang] ?? "#6366f1",
                        }}
                      />
                      {lang}{" "}
                      <span className="ml-1 text-[#8B8FA5]">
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
                    <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-[#8B8FA5]">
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
                    <p className="mt-3 text-[11px] font-medium text-[#8B8FA5]">
                      {vouch.author}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Link>
    </m.div>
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
    <section
      className="relative border-y border-[rgba(255,255,255,0.063)] py-10"
      style={{ background: "rgba(255,255,255,0.012)" }}
    >
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-12 px-5 sm:justify-between md:px-8">
        {eligible.map((stat) => (
          <div key={stat.label} className="text-center">
            <div className="font-display text-[32px] font-bold leading-none text-[#EAEDF3]">
              {stat.value}
            </div>
            <div className="mt-2 text-[12px] font-medium uppercase tracking-wide text-[#8B8FA5]">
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
  const primaryCard = VALUE_CARDS[0]!;
  const PrimaryIcon = primaryCard.Icon;

  return (
    <section className="relative px-5 py-24 md:px-8">
      <div className="mx-auto max-w-[1200px]">
        {withLabel && (
          <h2
            className="font-display text-[11px] font-bold uppercase text-[#8B8FA5]"
            style={{ letterSpacing: "1px" }}
          >
            WHY IT WORKS
          </h2>
        )}
        {/* Asymmetric layout: large card left, two stacked right */}
        <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Primary card — full height */}
          <div
            className="flex flex-col justify-between rounded-[20px] border border-[rgba(255,255,255,0.063)] bg-[rgba(255,255,255,0.024)] p-8 backdrop-blur-[56px]"
            style={{
              boxShadow:
                "0 12px 48px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.03)",
            }}
          >
            <div>
              <PrimaryIcon
                size={28}
                strokeWidth={1.5}
                className="text-[#3B82F6]"
                aria-hidden
              />
              <h3 className="mt-6 font-display text-[22px] font-semibold text-[#EAEDF3]">
                {primaryCard.title}
              </h3>
              <p className="mt-3 font-body text-[14px] leading-relaxed text-[#8B8FA5]">
                {primaryCard.body}
              </p>
            </div>
          </div>
          {/* Two stacked cards */}
          <div className="flex flex-col gap-5">
            {VALUE_CARDS.slice(1).map(({ Icon, title, body }) => (
              <div
                key={title}
                className="flex-1 rounded-[20px] border border-[rgba(255,255,255,0.063)] bg-[rgba(255,255,255,0.024)] p-6 backdrop-blur-[56px]"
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
                <h3 className="mt-4 font-display text-[18px] font-semibold text-[#EAEDF3]">
                  {title}
                </h3>
                <p className="mt-2 font-body text-[13px] leading-relaxed text-[#8B8FA5]">
                  {body}
                </p>
              </div>
            ))}
          </div>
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
    title: "Start your project page",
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
    <section className="relative px-5 py-16 md:px-8">
      <div className="mx-auto max-w-[1200px]">
        <div className="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
          {STEPS.map((step, idx) => (
            <div key={step.n}>
              <span className="font-mono text-[11px] font-medium text-[#5C6078]">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-1.5 font-display text-[15px] font-semibold text-[#EAEDF3]">
                {step.title}
              </h3>
              <p className="mt-1.5 font-body text-[13px] leading-relaxed text-[#8B8FA5]">
                {step.body}
              </p>
            </div>
          ))}
        </div>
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
    <section className="relative py-24">
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <div className="mb-6 flex items-end justify-between">
          <h2
            className="font-display text-[11px] font-bold uppercase text-[#8B8FA5]"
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
      </div>
      {/* Horizontal scroll rail */}
      <div className="scrollbar-hide -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 md:-mx-8 md:px-8">
        {/* Left spacer for centering on large screens */}
        <div
          className="hidden shrink-0 lg:block"
          style={{ width: "calc((100vw - 1200px) / 2 - 32px)" }}
        />
        {builders.map((b) => (
          <Link
            key={b.handle}
            href={`/b/${b.handle}`}
            aria-label={`View ${b.name}'s project page`}
            className="group relative block shrink-0 snap-start overflow-hidden rounded-[20px] border border-[rgba(255,255,255,0.063)] bg-[rgba(255,255,255,0.024)] backdrop-blur-[56px] transition-all duration-200 hover:-translate-y-1 hover:border-[rgba(59,130,246,0.2)] hover:shadow-[0_24px_60px_rgba(0,0,0,0.3)]"
            style={{ width: "280px", aspectRatio: "3 / 4" }}
          >
            {b.imageUrl ? (
              <div
                className="absolute inset-0 bg-cover bg-center"
                style={{ backgroundImage: `url(${b.imageUrl})` }}
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-display text-[48px] font-bold text-[rgba(255,255,255,0.08)]">
                  {b.name.charAt(0)}
                </span>
              </div>
            )}
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(to top, rgba(10,13,20,0.95) 0%, rgba(10,13,20,0.4) 40%, transparent 60%)",
              }}
            />
            <div className="absolute inset-x-0 bottom-0 p-5">
              <div className="font-display text-[16px] font-semibold text-[#EAEDF3]">
                {b.name}
              </div>
              <div className="mt-1 flex items-center gap-2 text-[13px] text-[#8B8FA5]">
                <span>{b.trackTag}</span>
                {b.projectCount && b.projectCount > 0 && (
                  <>
                    <span className="text-[#5C6078]">·</span>
                    <span>
                      {b.projectCount} project{b.projectCount !== 1 ? "s" : ""}
                    </span>
                  </>
                )}
              </div>
              {b.skill && (
                <div className="mt-2 inline-flex rounded-full border border-[rgba(255,255,255,0.1)] bg-[rgba(255,255,255,0.05)] px-2 py-0.5 text-[11px] font-medium text-[#8B8FA5]">
                  {b.skill}
                </div>
              )}
            </div>
          </Link>
        ))}
        {/* Right spacer */}
        <div
          className="hidden shrink-0 lg:block"
          style={{ width: "calc((100vw - 1200px) / 2 - 32px)" }}
        />
      </div>
    </section>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Block 6 — Cohort Callout
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function CohortCallout({ deadline }: { deadline?: CohortDeadline }) {
  return (
    <section
      className="relative py-16"
      style={{ background: "rgba(10,13,20,0.6)" }}
    >
      <div className="mx-auto flex max-w-[1200px] flex-col items-start gap-6 px-5 sm:flex-row sm:items-center sm:justify-between md:px-8">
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
            <div className="flex items-center justify-between text-[12px] text-[#8B8FA5]">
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
              <div className="grid grid-cols-1 gap-8 text-[12px] text-[#8B8FA5] sm:grid-cols-3">
                <div>
                  <div className="mb-3 font-display text-[11px] font-bold uppercase tracking-[1px] text-[#8B8FA5]">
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
                        href="/join"
                        className="transition-colors hover:text-[#8B8FA5]"
                      >
                        Start your project page
                      </Link>
                    </li>
                  </ul>
                </div>
                <div>
                  <div className="mb-3 font-display text-[11px] font-bold uppercase tracking-[1px] text-[#8B8FA5]">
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
                  <div className="mb-3 font-display text-[11px] font-bold uppercase tracking-[1px] text-[#8B8FA5]">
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
              <div className="mt-8 flex items-center justify-between text-[12px] text-[#8B8FA5]">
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

  const primaryHref = isAuthenticated ? "/dashboard" : "/join";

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
