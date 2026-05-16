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
import type { ProofVisibilitySummary } from "@/types/accelerator";

export interface BuilderShowcaseData {
  name: string;
  handle: string;
  featuredHref?: string;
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

type ProofVisibilityCardData = ProofVisibilitySummary & {
  isExample?: boolean;
  href?: string;
};

interface HomeScreenProps {
  showcase?: BuilderShowcaseData;
  proofStats?: ProofStat[];
  proofVisibility?: ProofVisibilityCardData[];
  /** Compressed alt-landing for /home: hero + 3-up value + footer only. */
  variant?: "landing" | "compressed";
}

const DEFAULT_SHOWCASE: BuilderShowcaseData = {
  name: "Maya Chen",
  handle: "maya-chen",
  featuredHref: "/example/community",
  oneLiner:
    "Student organizer turning practical AI learning into visible campus momentum.",
  languages: {
    Facilitation: 38,
    Operations: 28,
    Communication: 22,
    "AI workflow": 12,
  },
  projects: [
    {
      name: "AI Study Night",
      meta: "A campus workshop packaged with attendance, resources, participant feedback, and a clear next ask.",
    },
    {
      name: "Resource follow-up",
      meta: "Turned student questions into a reusable deck and repeatable event format.",
    },
  ],
  vouches: [
    {
      text: "Made the session practical enough that people could use the workflows the next day.",
      author: "Riley P., Student org officer",
    },
  ],
};

const EXAMPLE_PROOF_VISIBILITY: ProofVisibilityCardData[] = [
  {
    handle: "maya-chen",
    href: "/example/community",
    name: "AI Study Night",
    oneLiner:
      "A community project packaged with attendance, resources, and witnessed impact.",
    projectCount: 1,
    updateCount: 3,
    vouchCount: 1,
    readinessLabel: "Example path",
    featuredReason: "Shows community evidence",
    isExample: true,
  },
  {
    handle: "example",
    name: "Research project path",
    oneLiner: "A paper, prototype, and dated decisions made inspectable.",
    projectCount: 1,
    updateCount: 3,
    vouchCount: 0,
    readinessLabel: "Example path",
    featuredReason: "Shows dated progress",
    isExample: true,
  },
  {
    handle: "example",
    name: "Community build path",
    oneLiner: "A local project packaged with outcomes and witnesses.",
    projectCount: 1,
    updateCount: 2,
    vouchCount: 1,
    readinessLabel: "Example path",
    featuredReason: "Shows outside validation",
    isExample: true,
  },
];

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

  const featuredHref = preview.featuredHref ?? `/b/${preview.handle}`;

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
      <div className="relative z-10 mx-auto grid w-full max-w-[1200px] items-center gap-10 py-12 lg:grid-cols-[minmax(0,680px)_minmax(340px,1fr)] lg:gap-10 lg:py-16">
        <div className="max-w-[680px]">
          <p className="mb-5 text-[12px] font-semibold uppercase tracking-[0.14em] text-foreground-secondary">
            Open-source project accelerator for student work
          </p>
          <h1
            className="font-display text-[clamp(2.35rem,3.8vw,3.65rem)] font-semibold tracking-normal text-foreground"
            style={{ lineHeight: 1.03 }}
          >
            Turn your real student projects into dense, sendable pages that make
            people actually believe you built something.
          </h1>
          <p className="mt-6 max-w-[540px] font-body text-[18px] leading-8 text-foreground-secondary">
            Drop a project. Buffalo structures the evidence, shows what is
            missing, publishes the page, and helps you send the strongest link.
            Watch it get dense, publish, then send.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" aria-label="Create your profile">
              <Link href={primaryHref}>Drop a project</Link>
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
    {
      label: "project",
      x: "58%",
      y: "22%",
      tone: "bg-[#e897d2] text-[#211022]",
    },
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
      aria-label={`View ${preview.name}'s example project page`}
    >
      <div className="rounded-[34px] border border-glass-border-strong bg-background p-3 shadow-2xl shadow-black/10">
        <div className="overflow-hidden rounded-[26px] border border-glass-border bg-surface-elevated">
          <div className="flex items-center justify-between border-b border-glass-border bg-background/82 px-5 py-4">
            <div>
              <p className="font-display text-[15px] font-semibold text-foreground">
                {project.name}
              </p>
              <p className="mt-1 text-[12px] text-foreground-secondary">
                Project Builder by {preview.name}
              </p>
            </div>
            <span className="rounded-full bg-success/10 px-3 py-1 text-[12px] font-medium text-success">
              Ready to share
            </span>
          </div>
          <div className="grid gap-0 lg:grid-cols-[1fr_210px]">
            <div className="p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
                What this shows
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
                <ReadinessLine label="Density" value="84%" />
                <ReadinessLine label="Missing" value="1 witness" />
                <ReadinessLine label="Next" value="Ask for a vouch" />
              </div>
              <div className="mt-5 rounded-[18px] border border-glass-border bg-glass-fill px-4 py-3 text-[13px] leading-5 text-foreground-secondary">
                Add one outside validation and this project page is credible
                enough to send.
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
// Block 2 — Project Strip (only render if any stat ≥ 100)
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
    body: "Start with one project, repo, live URL, document, workflow, or description. Buffalo turns it into a structured project page.",
  },
  {
    Icon: Link2,
    title: "Fix the density gaps",
    body: "See what is missing across clarity, evidence, specificity, recency, skill evidence, outcomes, validation, and density.",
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
            DROP A PROJECT. MAKE IT DENSE. PUBLISH. SEND.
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
            From scattered work to sendable projects.
          </h2>
          <p className="mt-4 max-w-[430px] text-[15px] leading-7 text-foreground-secondary">
            Buffalo keeps the artifact visible, explains what is missing,
            publishes the project page, and gives the user one next action.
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
              Project page
            </h3>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                ["What this shows", "Auth, data model, shipped interface"],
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
// Block 4 — Project Visibility Rail
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function ProofVisibilityRail({ items }: { items: ProofVisibilityCardData[] }) {
  const hasLiveItems = items.length > 0;
  const cards = hasLiveItems ? items : EXAMPLE_PROOF_VISIBILITY;

  return (
    <section className="relative py-20">
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <div className="mb-6 grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div>
            <h2
              className="font-display text-[11px] font-bold uppercase text-foreground-secondary"
              style={{ letterSpacing: "1px" }}
            >
              {hasLiveItems ? "PROJECTS IN MOTION" : "EXAMPLE PROJECT PATHS"}
            </h2>
            <p className="mt-3 max-w-[640px] text-[15px] leading-6 text-foreground-secondary">
              {hasLiveItems
                ? "Public builders appear here when their work has real project signals attached: projects, updates, and vouches."
                : "Real public builders appear here as the network grows. These examples show the standard without pretending there is a crowd yet."}
            </p>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href="/example">View example</Link>
          </Button>
        </div>
      </div>
      {/* Horizontal scroll rail */}
      <div className="scrollbar-hide -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 md:-mx-8 md:px-8">
        {/* Left spacer for centering on large screens */}
        <div
          className="hidden shrink-0 lg:block"
          style={{ width: "calc((100vw - 1200px) / 2 - 32px)" }}
        />
        {cards.map((item, index) => (
          <Surface
            as={Link}
            key={`${item.handle}-${index}`}
            href={
              item.href ?? (item.isExample ? "/example" : `/b/${item.handle}`)
            }
            aria-label={
              item.isExample
                ? `View ${item.name}`
                : `View ${item.name}'s project-backed profile`
            }
            variant="panel"
            radius="md"
            padding="lg"
            interactive
            className="group block shrink-0 snap-start transition-[box-shadow,opacity,transform] duration-200 hover:-translate-y-1"
            style={{ width: "300px", minHeight: "260px" }}
          >
            <div className="flex h-full flex-col justify-between gap-6">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Badge
                      variant={item.isExample ? "secondary" : "blue"}
                      size="sm"
                      animated={false}
                      className="rounded-full"
                    >
                      {item.isExample ? "Example" : item.readinessLabel}
                    </Badge>
                    <h3 className="mt-4 line-clamp-2 text-[20px] font-semibold leading-tight text-foreground">
                      {item.name}
                    </h3>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-glass-border bg-glass-fill-elevated text-[15px] font-semibold text-foreground-secondary">
                    {item.name.charAt(0)}
                  </span>
                </div>
                <p className="mt-3 line-clamp-3 text-[14px] leading-6 text-foreground-secondary">
                  {item.oneLiner ?? "A dense project page people can inspect."}
                </p>
              </div>
              <div>
                <div className="mb-4 rounded-overlay border border-glass-border bg-background/70 px-3 py-2 text-[13px] font-medium text-foreground">
                  {item.featuredReason}
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <ProofVisibilityStat
                    value={item.projectCount}
                    label="Projects"
                  />
                  <ProofVisibilityStat
                    value={item.updateCount}
                    label="Updates"
                  />
                  <ProofVisibilityStat
                    value={item.vouchCount}
                    label="Vouches"
                  />
                </div>
              </div>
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

function ProofVisibilityStat({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  return (
    <div className="rounded-overlay border border-glass-border bg-glass-fill px-2 py-2">
      <div className="text-[16px] font-semibold tabular-nums text-foreground">
        {value}
      </div>
      <div className="mt-0.5 text-[10px] uppercase tracking-[0.08em] text-foreground-secondary">
        {label}
      </div>
    </div>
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
                        href="/join"
                        className="transition-colors hover:text-foreground"
                      >
                        Drop a project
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
                  Built on Buffalo Projects · Create projects you can send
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
  proofVisibility = [],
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

  const primaryHref = isAuthenticated ? "/app/projects/new" : "/join";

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
      <ProofVisibilityRail items={proofVisibility} />
      <ThreeUpValue />
      <PublicFooter />
    </div>
  );
}
