"use client";

import {
  CheckCircle2,
  Crosshair,
  FolderOpen,
  Link2,
  Send,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  Badge,
  Button,
  Gravity,
  MatterBody,
  Surface,
} from "@/components/ui-next";
import { cn } from "@/lib/utils";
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

interface HomeScreenProps {
  showcase?: BuilderShowcaseData;
  proofStats?: ProofStat[];
  featuredBuilders?: FeaturedBuilder[];
  /** Compressed alt-landing for /home: hero + 3-up value + footer only. */
  variant?: "landing" | "compressed";
}

const DEFAULT_SHOWCASE: BuilderShowcaseData = {
  name: "Jacob Rhinehart",
  handle: "jacob-rhinehart",
  oneLiner: "Turning real student work into proof people can inspect and send.",
  languages: {
    TypeScript: 54,
    Python: 24,
    JavaScript: 14,
    CSS: 8,
  },
  projects: [
    {
      name: "buffalo-proof-studio",
      meta: "A compressed proof workflow with evidence, milestones, readiness, and share links.",
    },
    {
      name: "signal-board",
      meta: "Turns shipped work into clear proof a reviewer can inspect and act on.",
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
      className="relative flex min-h-[92svh] items-center overflow-hidden bg-background px-5 pt-16 md:px-8"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            "radial-gradient(circle at 74% 30%, hsl(var(--primary) / 0.10), transparent 28%), linear-gradient(180deg, transparent 0%, hsl(var(--surface) / 0.7) 100%)",
          maskImage:
            "linear-gradient(to bottom, transparent 0%, black 12%, black 72%, transparent 100%)",
        }}
      />
      <HeroPhysicsChips />
      <div className="relative z-10 mx-auto grid w-full max-w-[1200px] items-center gap-12 py-14 lg:grid-cols-[minmax(0,520px)_minmax(420px,1fr)] lg:gap-16 lg:py-20">
        <div className="max-w-[620px]">
          <h1
            className="font-display text-[clamp(3rem,7vw,5.7rem)] font-semibold tracking-normal text-foreground"
            style={{ lineHeight: 0.98 }}
          >
            Turn real work into proof you can send.
          </h1>
          <p className="mt-6 max-w-[540px] font-body text-[18px] leading-8 text-foreground-secondary">
            Paste what you built. Buffalo structures the proof, shows what is
            missing, publishes the page, and helps you send the strongest link.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" aria-label="Create your profile">
              <Link href={primaryHref}>Start proof workflow</Link>
            </Button>
            <Button asChild variant="ghost" size="lg">
              <Link href={featuredHref}>View example</Link>
            </Button>
          </div>
          <ComposerPrompt primaryHref={primaryHref} />
        </div>
        <div className="min-w-0">
          <ProofPacketMockup preview={preview} href={featuredHref} />
        </div>
      </div>
    </section>
  );
}

function HeroPhysicsChips() {
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    setShouldRender(
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  }, []);

  if (!shouldRender) {
    return null;
  }

  const chips = [
    { label: "repo", x: "63%", y: "12%", tone: "bg-[#1356ff] text-white" },
    { label: "demo", x: "78%", y: "18%", tone: "bg-[#f2cf35] text-[#17130a]" },
    { label: "metric", x: "70%", y: "6%", tone: "bg-[#1f464d] text-white" },
    { label: "vouch", x: "88%", y: "28%", tone: "bg-[#df6a4f] text-white" },
    { label: "proof", x: "58%", y: "22%", tone: "bg-[#e897d2] text-[#211022]" },
  ];

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 hidden lg:block"
    >
      <Gravity
        addTopWall={false}
        className="pointer-events-auto"
        gravity={{ x: 0, y: 0.72 }}
      >
        {chips.map((chip, index) => (
          <MatterBody
            key={chip.label}
            x={chip.x}
            y={chip.y}
            angle={index % 2 === 0 ? -8 : 9}
            matterBodyOptions={{ friction: 0.45, restitution: 0.28 }}
          >
            <span
              className={cn(
                "block select-none rounded-full px-6 py-3 font-display text-[22px] font-semibold shadow-xl shadow-black/10",
                chip.tone,
              )}
            >
              {chip.label}
            </span>
          </MatterBody>
        ))}
      </Gravity>
    </div>
  );
}

function ComposerPrompt({ primaryHref }: { primaryHref: string }) {
  return (
    <Link
      href={primaryHref}
      className="mt-8 flex min-h-[58px] max-w-[520px] items-center gap-3 rounded-[22px] border border-glass-border bg-background/86 px-4 py-3 shadow-2xl shadow-black/10 backdrop-blur-md transition-colors hover:border-foreground/20"
    >
      <span className="min-w-0 flex-1 text-left text-[15px] text-foreground-secondary">
        What did you build?
      </span>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
        <Send size={16} strokeWidth={1.8} />
      </span>
    </Link>
  );
}

function ProofPacketMockup({
  preview,
  href,
}: {
  preview: BuilderShowcaseData;
  href: string;
}) {
  const project = preview.projects[0] ?? DEFAULT_SHOWCASE.projects[0]!;
  return (
    <Link
      href={href}
      className="group ml-auto block w-full max-w-[590px]"
      aria-label={`View ${preview.name}'s example proof packet`}
    >
      <div className="rounded-[34px] border border-glass-border-strong bg-background p-3 shadow-2xl shadow-black/10">
        <div className="overflow-hidden rounded-[26px] border border-glass-border bg-surface-elevated">
          <div className="flex items-center justify-between border-b border-glass-border bg-background/82 px-5 py-4">
            <div>
              <p className="font-display text-[15px] font-semibold text-foreground">
                {project.name}
              </p>
              <p className="mt-1 text-[12px] text-foreground-secondary">
                Proof workflow by {preview.name}
              </p>
            </div>
            <span className="rounded-full bg-success/10 px-3 py-1 text-[12px] font-medium text-success">
              Ready to share
            </span>
          </div>
          <div className="grid gap-0 lg:grid-cols-[1fr_210px]">
            <div className="p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
                What this proves
              </p>
              <h2 className="mt-3 max-w-[390px] text-[28px] font-semibold leading-tight text-foreground">
                Shipped a working product, not just a claim.
              </h2>
              <p className="mt-4 text-[14px] leading-6 text-foreground-secondary">
                {project.meta}
              </p>
              <div className="mt-6 space-y-3">
                {[
                  "Live artifact and repository attached",
                  "Skills mapped to evidence",
                  "Current ask is explicit",
                ].map((item) => (
                  <div key={item} className="flex items-center gap-3">
                    <CheckCircle2
                      size={17}
                      strokeWidth={1.8}
                      className="text-success"
                    />
                    <span className="text-[14px] text-foreground">{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <aside className="border-t border-glass-border bg-background/72 p-5 lg:border-l lg:border-t-0">
              <p className="text-[12px] font-medium text-foreground">
                Buffalo Assistant
              </p>
              <div className="mt-4 space-y-3">
                <ReadinessLine label="Readiness" value="84%" />
                <ReadinessLine label="Missing" value="1 witness" />
                <ReadinessLine label="Next" value="Ask for a vouch" />
              </div>
              <div className="mt-5 rounded-[18px] border border-glass-border bg-glass-fill px-4 py-3 text-[13px] leading-5 text-foreground-secondary">
                Add one outside validation and this packet is credible enough to
                send.
              </div>
            </aside>
          </div>
        </div>
      </div>
    </Link>
  );
}

function ReadinessLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-glass-border pb-2 last:border-b-0">
      <span className="text-[12px] text-foreground-secondary">{label}</span>
      <span className="text-[12px] font-medium text-foreground">{value}</span>
    </div>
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
    title: "Capture the work",
    body: "Start with one project, repo, live URL, document, workflow, or description. Buffalo turns it into a structured proof packet.",
  },
  {
    Icon: Link2,
    title: "Fix the proof gaps",
    body: "See what is missing across clarity, evidence, specificity, recency, skill proof, outcomes, validation, and readiness.",
  },
  {
    Icon: Crosshair,
    title: "Send with context",
    body: "Publish the profile or project link, send it toward a goal, and use opens, clicks, and vouches to decide what to improve next.",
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
            CAPTURE WORK. COMPRESS PROOF. SEND THE LINK.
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

function BeforeAfterProof() {
  return (
    <section className="relative px-5 py-24 md:px-8">
      <div className="mx-auto grid max-w-[1200px] gap-6 lg:grid-cols-[0.78fr_1.22fr]">
        <div>
          <h2 className="font-display text-[34px] font-semibold leading-tight text-foreground md:text-[48px]">
            From scattered work to sendable proof.
          </h2>
          <p className="mt-4 max-w-[430px] text-[15px] leading-7 text-foreground-secondary">
            Buffalo keeps the artifact visible, explains what is missing,
            publishes the proof page, and gives the user one next action.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-[0.78fr_1.22fr]">
          <Surface
            variant="ghost"
            radius="xl"
            padding="lg"
            className="border-glass-border bg-background"
          >
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
              Before
            </p>
            <p className="mt-5 text-[24px] font-semibold leading-snug text-foreground-secondary">
              &ldquo;Built an app with React.&rdquo;
            </p>
          </Surface>
          <Surface
            variant="solid"
            radius="xl"
            padding="lg"
            className="bg-surface-elevated"
          >
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
              After
            </p>
            <h3 className="mt-4 text-[24px] font-semibold text-foreground">
              Project proof packet
            </h3>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                ["What this proves", "Auth, data model, shipped interface"],
                ["Evidence", "Repo, live link, work log, screenshot"],
                ["Skills", "React, Firebase, product judgment"],
                ["Current ask", "Review, vouch, collaborate"],
              ].map(([label, body]) => (
                <div
                  key={label}
                  className="rounded-[18px] border border-glass-border bg-background px-4 py-3"
                >
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-foreground-secondary">
                    {label}
                  </p>
                  <p className="mt-2 text-[13px] leading-5 text-foreground">
                    {body}
                  </p>
                </div>
              ))}
            </div>
          </Surface>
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
            className="group relative block shrink-0 snap-start overflow-hidden transition-[box-shadow,opacity,transform] duration-200 hover:-translate-y-1"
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
                  Built on Buffalo Projects · Create proof you can send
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
  variant = "landing",
}: HomeScreenProps) {
  const { user, loading, initialized } = useAuthStore();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const isAuthenticated = mounted && initialized && !loading && !!user;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Prefetch Now for authenticated visitors landing on the page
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
      <BeforeAfterProof />
      <ThreeUpValue />
      <FeaturedBuilders builders={featuredBuilders} />
      <PublicFooter />
    </div>
  );
}
