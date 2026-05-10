"use client";

import { Crosshair, FolderOpen, Link2, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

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

const DEFAULT_SHOWCASE: BuilderShowcaseData = {
  name: "Jacob Rhinehart",
  handle: "jacob-rhinehart",
  oneLiner: "Building inspectable proof from real student projects.",
  languages: {
    TypeScript: 54,
    Python: 24,
    JavaScript: 14,
    CSS: 8,
  },
  projects: [
    {
      name: "buffalo-platform",
      meta: "Project-backed profiles with evidence, milestones, and share links.",
    },
    {
      name: "signal-board",
      meta: "Turns shipped work into clear proof a reviewer can inspect.",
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
      className="relative flex min-h-[86svh] items-center overflow-hidden bg-background px-5 md:px-8"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(circle at 72% 36%, hsl(var(--primary) / 0.14), transparent 30%), linear-gradient(90deg, hsl(var(--glass-border)) 1px, transparent 1px), linear-gradient(0deg, hsl(var(--glass-border)) 1px, transparent 1px)",
          backgroundSize: "auto, 88px 88px, 88px 88px",
          maskImage:
            "linear-gradient(to bottom, transparent 0%, black 12%, black 72%, transparent 100%)",
        }}
      />
      <div className="relative z-10 mx-auto grid w-full max-w-[1200px] items-center gap-10 py-14 lg:grid-cols-[minmax(0,560px)_minmax(360px,1fr)] lg:gap-14 lg:py-20">
        <div className="max-w-[620px]">
          <p
            className="font-display text-[11px] font-semibold uppercase text-foreground-secondary"
            style={{ letterSpacing: "0.18em" }}
          >
            PROJECT-BACKED PROFILES FOR STUDENTS
          </p>
          <h1
            className="mt-4 font-display text-[clamp(2.55rem,7vw,4.6rem)] font-semibold tracking-normal text-foreground"
            style={{ lineHeight: 1.1 }}
          >
            A profile that proves what you built.
          </h1>
          <p className="mt-5 max-w-[540px] font-body text-[17px] leading-7 text-foreground-secondary">
            Buffalo Projects helps students turn projects, progress, evidence,
            and outcomes into a profile people can inspect and share.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" aria-label="Create your profile">
              <Link href={primaryHref}>Start with one project</Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href={featuredHref}>View example</Link>
            </Button>
          </div>
          <p className="mt-5 font-body text-[12px] text-foreground-secondary">
            Free. No waitlist. Built so your proof can travel anywhere.
          </p>
        </div>
        <div className="min-w-0">
          <Link
            href={featuredHref}
            className="group relative ml-auto block aspect-[4/3] w-full max-w-[560px] overflow-hidden rounded-overlay border border-glass-border bg-surface"
            aria-label={`View ${preview.name}'s example profile`}
          >
            <Image
              src="/og-image.png"
              alt=""
              fill
              priority
              className="object-cover opacity-95 transition-transform duration-300 group-hover:scale-[1.02]"
            />
            <div className="absolute inset-x-0 bottom-0 bg-background/82 px-5 py-4 backdrop-blur-md">
              <p className="font-display text-[15px] font-semibold text-foreground">
                {preview.name}
              </p>
              <p className="mt-1 line-clamp-1 text-[13px] text-foreground-secondary">
                {preview.oneLiner}
              </p>
            </div>
          </Link>
        </div>
      </div>
    </section>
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
    title: "Create a profile",
    body: "Start with one project. Add the repo, live URL, screenshot, doc, or metric that proves the work exists.",
  },
  {
    Icon: Link2,
    title: "Attach one proof point",
    body: "Use the repo, live URL, screenshot, doc, commit, or vouch that lets someone inspect the work without a meeting.",
  },
  {
    Icon: Crosshair,
    title: "Send the page",
    body: "Share the public profile when the project has enough context for a reviewer to understand what you made and why it matters.",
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
            CREATE PROFILE. ADD PROJECTS. PROVE THE WORK.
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
// Block 4 — Featured Project Pages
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
            BUILDERS IN MOTION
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
            aria-label={`View ${b.name}'s project-backed profile`}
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
// Block 5 — Cohort Callout
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function CohortCallout({ deadline }: { deadline?: CohortDeadline }) {
  return (
    <section className="relative bg-surface py-16">
      <div className="mx-auto flex max-w-[1200px] flex-col items-start gap-6 px-5 sm:flex-row sm:items-center sm:justify-between md:px-8">
        <div className="max-w-[640px]">
          <h2 className="font-display text-[18px] font-semibold text-foreground">
            Five weeks to create proof people can inspect.
          </h2>
          <p className="mt-2 font-body text-[13px] text-foreground-secondary">
            Cohorts add small pods, weekly shipping, and public project proof at
            the end.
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
        <Button asChild variant="secondary" className="w-full sm:w-auto">
          <Link href="/signup?intent=proof-page&redirect=%2Fapp%2Fprojects%2Fnew">
            Create proof profile
          </Link>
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
                        href="/example"
                        className="transition-colors hover:text-foreground"
                      >
                        Example
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/how-it-works"
                        className="transition-colors hover:text-foreground"
                      >
                        How it works
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/signup?intent=proof-page&redirect=%2Fapp%2Fprojects%2Fnew"
                        className="transition-colors hover:text-foreground"
                      >
                        Create profile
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
                <span>
                  Built on Buffalo Projects · Create your own project-backed
                  profile
                </span>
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
  const { user, loading, initialized } = useAuthStore();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const isAuthenticated = mounted && initialized && !loading && !!user;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Prefetch dashboard for authenticated visitors landing on the page
  useEffect(() => {
    if (isAuthenticated) {
      router.prefetch("/app");
    }
  }, [isAuthenticated, router]);

  const primaryHref = isAuthenticated
    ? "/app/projects/new"
    : "/signup?intent=proof-page&redirect=%2Fapp%2Fprojects%2Fnew";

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
      <FeaturedBuilders builders={featuredBuilders} />
      <CohortCallout deadline={cohortDeadline} />
      <PublicFooter />
    </div>
  );
}
