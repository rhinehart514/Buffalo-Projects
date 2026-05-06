"use client";

import { m } from "framer-motion";
import { Crosshair, FolderOpen, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { Badge, Button, Surface } from "@/components/ui-next";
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

const DEFAULT_SHOWCASE: BuilderShowcaseData = {
  name: "Jacob Rhinehart",
  handle: "jacob-rhinehart",
  oneLiner: "Building tools that connect student work to real opportunity.",
  languages: {
    TypeScript: 54,
    Python: 24,
    JavaScript: 14,
    CSS: 8,
  },
  projects: [
    {
      name: "buffalo-platform",
      meta: "Open accelerator for student builders, proof pages, and opportunity matching.",
    },
    {
      name: "signal-board",
      meta: "Turns artifacts, skills, and witnessed progress into visible matches.",
    },
  ],
  vouches: [
    {
      text: "Showed up consistently and made the work easy to follow.",
      author: "Laney F., Product",
    },
  ],
};

function isWeakShowcaseLine(value?: string): boolean {
  if (!value) {
    return true;
  }
  const normalized = value.trim().toLowerCase();
  return normalized.length < 18 || normalized === "building...";
}

function normalizeShowcase(
  showcase?: BuilderShowcaseData,
): BuilderShowcaseData {
  if (!showcase) {
    return DEFAULT_SHOWCASE;
  }

  return {
    ...DEFAULT_SHOWCASE,
    ...showcase,
    oneLiner: isWeakShowcaseLine(showcase.oneLiner)
      ? DEFAULT_SHOWCASE.oneLiner
      : showcase.oneLiner,
    languages:
      showcase.languages && Object.keys(showcase.languages).length > 0
        ? showcase.languages
        : DEFAULT_SHOWCASE.languages,
    projects:
      showcase.projects.length > 0
        ? showcase.projects
        : DEFAULT_SHOWCASE.projects,
    vouches:
      showcase.vouches.length > 0 ? showcase.vouches : DEFAULT_SHOWCASE.vouches,
  };
}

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
  const preview = normalizeShowcase(showcase);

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

  const featuredHref = `/b/${preview.handle}`;

  return (
    <section
      ref={heroRef}
      className="relative flex min-h-[92svh] items-center overflow-hidden bg-background px-5 md:px-8"
    >
      <div className="relative z-10 mx-auto grid w-full max-w-[1200px] items-center gap-10 py-20 lg:grid-cols-[minmax(0,560px)_minmax(420px,1fr)] lg:gap-12">
        <div className="max-w-[620px]">
          <p
            className="font-display text-[11px] font-semibold uppercase text-foreground-secondary"
            style={{ letterSpacing: "0.18em" }}
          >
            OPEN-SOURCE ACCELERATOR · PROOF-FIRST WORK PROFILES
          </p>
          <h1
            className="mt-4 font-display text-[clamp(2.55rem,7vw,4.6rem)] font-semibold tracking-normal text-foreground"
            style={{ lineHeight: 1.1 }}
          >
            Your work is the resume. Everything else is theater.
          </h1>
          <p className="mt-5 max-w-[540px] font-body text-[17px] leading-7 text-foreground-secondary">
            Buffalo turns scattered projects, logs, and witnesses into one proof
            page people can inspect, trust, and share. No stale portfolio. No
            performance theater.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button
              asChild
              size="lg"
              aria-label="Start building your proof page"
            >
              <Link href={primaryHref}>Start your project page</Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href={featuredHref}>See a project page</Link>
            </Button>
          </div>
          <p className="mt-5 font-body text-[12px] text-foreground-secondary">
            Free. No waitlist. Built for work people can verify.
          </p>
        </div>
        <div className="pointer-events-none hidden min-w-0 sm:block">
          <div className="ml-auto w-full max-w-[590px] opacity-90 lg:opacity-100">
            <ShowcaseMock data={preview} />
          </div>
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
          <Badge
            variant="blue"
            size="sm"
            animated={false}
            className="gap-1.5 rounded-full"
          >
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
            </span>
            Live preview
          </Badge>
        </div>
        <Surface
          variant="accent"
          radius="lg"
          padding="none"
          className="overflow-hidden transition-transform duration-300 group-hover:rotate-0"
        >
          {/* Browser chrome */}
          <div className="border-b border-glass-border bg-glass-fill px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex gap-1.5">
                <div className="h-2.5 w-2.5 rounded-full bg-foreground-secondary/30" />
                <div className="h-2.5 w-2.5 rounded-full bg-foreground-secondary/20" />
                <div className="h-2.5 w-2.5 rounded-full bg-foreground-secondary/15" />
              </div>
              <div className="ml-3 flex-1 rounded-md bg-glass-fill-elevated px-3 py-1.5">
                <span className="font-mono text-[11px] text-foreground-secondary">
                  buffaloprojects.com/b/
                  <span>{data.handle}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-start gap-4">
              {data.avatarUrl ? (
                <div
                  className="h-14 w-14 shrink-0 rounded-full bg-cover bg-center ring-2 ring-glass-border"
                  style={{ backgroundImage: `url(${data.avatarUrl})` }}
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-glass-fill-elevated ring-2 ring-glass-border">
                  <span className="font-display text-lg font-semibold text-foreground-secondary">
                    {data.name.charAt(0)}
                  </span>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="font-display text-[18px] font-semibold tracking-tight text-foreground">
                  {data.name}
                </div>
                {data.oneLiner && (
                  <p className="mt-1 text-[13px] text-foreground-secondary">
                    {data.oneLiner}
                  </p>
                )}
              </div>
            </div>

            {topLanguages.length > 0 && (
              <div className="mt-5">
                <div className="flex h-1 overflow-hidden rounded-full bg-glass-fill-elevated">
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
                      className="flex items-center text-[11px] text-foreground-secondary"
                    >
                      <span
                        className="mr-1.5 inline-block h-2 w-2 rounded-full"
                        style={{
                          backgroundColor: LANG_COLORS[lang] ?? "#6366f1",
                        }}
                      />
                      {lang}{" "}
                      <span className="ml-1 text-foreground-secondary">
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
                  className="rounded-[14px] border border-glass-border bg-glass-fill p-3.5"
                >
                  <span className="font-mono text-[13px] text-foreground">
                    {project.name}
                  </span>
                  {project.meta && (
                    <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-foreground-secondary">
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
                    className="rounded-[14px] border border-glass-border bg-glass-fill p-4"
                  >
                    <p className="text-[13px] leading-relaxed text-foreground-secondary">
                      &ldquo;{vouch.text}&rdquo;
                    </p>
                    <p className="mt-3 text-[11px] font-medium text-foreground-secondary">
                      {vouch.author}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Surface>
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
    <section className="relative border-y border-glass-border bg-glass-fill py-10">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-12 px-5 sm:justify-between md:px-8">
        {eligible.map((stat) => (
          <div key={stat.label} className="text-center">
            <div className="font-display text-[32px] font-bold leading-none text-foreground">
              {stat.value}
            </div>
            <div className="mt-2 text-[12px] font-medium uppercase tracking-wide text-foreground-secondary">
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
    title: "Your page builds itself",
    body: "Connect GitHub, paste a live URL, or add the artifact manually. Every project, milestone, and evidence link makes the proof page harder to ignore.",
  },
  {
    Icon: Users,
    title: "Your work gets witnessed",
    body: "Vouches come from people who saw you build, not strangers endorsing skills they've never seen. Structured. Attributed. Permanent.",
  },
  {
    Icon: Crosshair,
    title: "Be found for what you build",
    body: "Opportunities match to the skills and signals visible in your actual work, not your job title, school, or how polished your resume sounds.",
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
            className="font-display text-[11px] font-bold uppercase text-foreground-secondary"
            style={{ letterSpacing: "1px" }}
          >
            WHY IT WORKS
          </h2>
        )}
        {/* Asymmetric layout: large card left, two stacked right */}
        <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Primary card — full height */}
          <Surface
            variant="panel"
            radius="lg"
            padding="xl"
            className="flex flex-col justify-between"
          >
            <div>
              <PrimaryIcon
                size={28}
                strokeWidth={1.5}
                className="text-primary"
                aria-hidden
              />
              <h3 className="mt-6 font-display text-[22px] font-semibold text-foreground">
                {primaryCard.title}
              </h3>
              <p className="mt-3 font-body text-[14px] leading-relaxed text-foreground-secondary">
                {primaryCard.body}
              </p>
            </div>
          </Surface>
          {/* Two stacked cards */}
          <div className="flex flex-col gap-5">
            {VALUE_CARDS.slice(1).map(({ Icon, title, body }) => (
              <Surface
                key={title}
                variant="panel"
                radius="lg"
                padding="xl"
                className="flex-1"
              >
                <Icon
                  size={24}
                  strokeWidth={1.5}
                  className="text-primary"
                  aria-hidden
                />
                <h3 className="mt-4 font-display text-[18px] font-semibold text-foreground">
                  {title}
                </h3>
                <p className="mt-2 font-body text-[13px] leading-relaxed text-foreground-secondary">
                  {body}
                </p>
              </Surface>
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
    title: "Start with one artifact",
    body: "Paste a repo, live URL, or plain-language description. No waitlist, no application.",
  },
  {
    n: "STEP 02",
    title: "Claim your page",
    body: "Create the account and handle that turn that artifact into a public proof page.",
  },
  {
    n: "STEP 03",
    title: "Log your work",
    body: "Publish milestones and weekly notes so momentum shows up as history — cohort organizers use the same signals as hiring loops.",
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
              <span className="font-mono text-[11px] font-medium text-foreground-secondary">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-1.5 font-display text-[15px] font-semibold text-foreground">
                {step.title}
              </h3>
              <p className="mt-1.5 font-body text-[13px] leading-relaxed text-foreground-secondary">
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
            className="font-display text-[11px] font-bold uppercase text-foreground-secondary"
            style={{ letterSpacing: "1px" }}
          >
            FEATURED BUILDERS
          </h2>
          <Link
            href="/example"
            className="text-[13px] font-medium text-primary/75 transition-colors hover:text-primary"
          >
            View example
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
          <Surface
            as={Link}
            key={b.handle}
            href={`/b/${b.handle}`}
            aria-label={`View ${b.name}'s project page`}
            variant="panel"
            radius="lg"
            padding="none"
            interactive
            className="group relative block shrink-0 snap-start overflow-hidden transition-all duration-200 hover:-translate-y-1"
            style={{ width: "280px", aspectRatio: "3 / 4" }}
          >
            {b.imageUrl ? (
              <div
                className="absolute inset-0 bg-cover bg-center"
                style={{ backgroundImage: `url(${b.imageUrl})` }}
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-display text-[48px] font-bold text-foreground-secondary/20">
                  {b.name.charAt(0)}
                </span>
              </div>
            )}
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(to top, hsl(var(--background)) 0%, hsl(var(--background) / 0.42) 40%, transparent 60%)",
              }}
            />
            <div className="absolute inset-x-0 bottom-0 p-5">
              <div className="font-display text-[16px] font-semibold text-foreground">
                {b.name}
              </div>
              <div className="mt-1 flex items-center gap-2 text-[13px] text-foreground-secondary">
                <span>{b.trackTag}</span>
                {b.projectCount && b.projectCount > 0 && (
                  <>
                    <span className="text-foreground-secondary/70">·</span>
                    <span>
                      {b.projectCount} project{b.projectCount !== 1 ? "s" : ""}
                    </span>
                  </>
                )}
              </div>
              {b.skill && (
                <Badge
                  variant="secondary"
                  size="sm"
                  animated={false}
                  className="mt-2 rounded-full"
                >
                  {b.skill}
                </Badge>
              )}
            </div>
          </Surface>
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
    <section className="relative bg-surface py-16">
      <div className="mx-auto flex max-w-[1200px] flex-col items-start gap-6 px-5 sm:flex-row sm:items-center sm:justify-between md:px-8">
        <div className="max-w-[640px]">
          <h2 className="font-display text-[18px] font-semibold text-foreground">
            Solo builders get a project page. Cohort builders get a career.
          </h2>
          <p className="mt-2 font-body text-[13px] text-foreground-secondary">
            5 weeks. Small pods. Ship something real. Starting in WNY, open
            everywhere.
          </p>
          {deadline && deadline.daysRemaining > 0 && (
            <Badge
              variant="amber"
              size="md"
              animated={false}
              className="mt-3 rounded-full"
            >
              Cohort closes in {deadline.daysRemaining} days
            </Badge>
          )}
        </div>
        <Button asChild className="w-full sm:w-auto">
          <Link href="/join">Join the cohort</Link>
        </Button>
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
        <div className="border-t border-glass-border pt-8">
          {minimal ? (
            <div className="flex items-center justify-between text-[12px] text-foreground-secondary">
              <span className="font-display font-medium text-foreground">
                Buffalo Projects
              </span>
              <div className="flex items-center gap-5">
                <Link
                  href="/legal/privacy"
                  className="transition-colors hover:text-foreground"
                >
                  Privacy
                </Link>
                <Link
                  href="/legal/terms"
                  className="transition-colors hover:text-foreground"
                >
                  Terms
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-8 text-[12px] text-foreground-secondary sm:grid-cols-3">
                <div>
                  <div className="mb-3 font-display text-[11px] font-bold uppercase tracking-[1px] text-foreground-secondary">
                    Product
                  </div>
                  <ul className="space-y-2">
                    <li>
                      <Link
                        href="/opportunities"
                        className="transition-colors hover:text-foreground"
                      >
                        Opportunities
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/join"
                        className="transition-colors hover:text-foreground"
                      >
                        Cohort
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/signup"
                        className="transition-colors hover:text-foreground"
                      >
                        Start your project page
                      </Link>
                    </li>
                  </ul>
                </div>
                <div>
                  <div className="mb-3 font-display text-[11px] font-bold uppercase tracking-[1px] text-foreground-secondary">
                    Legal
                  </div>
                  <ul className="space-y-2">
                    <li>
                      <Link
                        href="/legal/privacy"
                        className="transition-colors hover:text-foreground"
                      >
                        Privacy
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/legal/terms"
                        className="transition-colors hover:text-foreground"
                      >
                        Terms
                      </Link>
                    </li>
                  </ul>
                </div>
                <div>
                  <div className="mb-3 font-display text-[11px] font-bold uppercase tracking-[1px] text-foreground-secondary">
                    Contact
                  </div>
                  <ul className="space-y-2">
                    <li>
                      <a
                        href="mailto:hi@buffaloprojects.com"
                        className="transition-colors hover:text-foreground"
                      >
                        hi@buffaloprojects.com
                      </a>
                    </li>
                  </ul>
                </div>
              </div>
              <div className="mt-8 flex items-center justify-between text-[12px] text-foreground-secondary">
                <span className="font-display font-medium text-foreground">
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
      router.prefetch("/app");
    }
  }, [isAuthenticated, router]);

  if (loading) {
    return <div className="min-h-screen bg-background" />;
  }

  const primaryHref = isAuthenticated ? "/app" : "/join";

  if (variant === "compressed") {
    return (
      <div className="relative flex min-h-screen flex-col bg-background text-foreground">
        <Hero primaryHref={primaryHref} showcase={showcase} />
        <ThreeUpValue withLabel={false} />
        <PublicFooter minimal />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-background text-foreground">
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
