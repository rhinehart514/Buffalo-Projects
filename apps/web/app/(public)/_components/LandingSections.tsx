"use client";

import { ArrowRight, UserRound } from "lucide-react";
import { Link } from "next-view-transitions";
import type { ReactNode } from "react";

import { CohortWaitlistForm } from "./CohortWaitlistForm";
import { PixelReveal } from "./PixelReveal";
import {
  buildProductTwinPreview,
  type ProductRecordCard,
} from "./productRecord";

import {
  Badge,
  Button,
  Display,
  JsonTwin,
  RecordCard,
  Row,
  StatusGlyph,
} from "@/components/ui-next";

/**
 * LandingSections — the scroll-based body of the landing, below the hero.
 *
 * One idea + one visual per band, oversized type, generous whitespace, dark
 * register — the bar set by the Mobbin references (Linear / Cursor / GitHub /
 * Graphite). Each band materializes through the pixel-reveal transition on
 * scroll, so the whole page shares one pixel idiom with the hero load reveal.
 *
 * Reworked onto the design system: headlines are the Display primitive, eyebrows
 * use the .eyebrow utility (no mono in chrome), the section visuals ride the one
 * frosted register (.glass-surface) with Badge source-logos and StatusGlyph
 * (shape-encoded state, never a status dot), and CTAs are the Button primitive.
 * Copy is product-true and unchanged.
 */

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow mb-4">{children}</p>;
}

function Band({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className="border-t border-border/60 px-6 py-24 md:px-10 md:py-32">
      <PixelReveal
        className={`mx-auto grid w-full max-w-[1100px] items-center gap-12 lg:grid-cols-2 lg:gap-16 ${className ?? ""}`}
        durationMs={900}
      >
        {children}
      </PixelReveal>
    </section>
  );
}

// ── section visuals (polished dark mocks) ───────────────────────────────────

function SourcesVisual() {
  // tone maps to the one telemetry vocabulary (StatusGlyph): live = blue,
  // building = amber — shape-encoded, never a bare colored dot.
  const rows = [
    {
      logo: "terminal" as const,
      label: "Terminal · CLI",
      note: "Logs your work as you ship",
      tone: "live" as const,
    },
    {
      logo: "github" as const,
      label: "GitHub",
      note: "Commits become milestones",
      tone: "live" as const,
    },
    {
      logo: "mcp" as const,
      label: "AI tools · MCP",
      note: "Your co-pilot writes the record",
      tone: "building" as const,
    },
  ];
  return (
    <div className="glass-surface rounded-card p-4">
      <div className="mb-3 flex items-center justify-between px-1">
        <span className="text-[12px] font-medium text-foreground-secondary">
          Sources
        </span>
        <span className="text-[11px] text-foreground-secondary/70">
          connected once
        </span>
      </div>
      <div className="flex flex-col gap-2">
        {rows.map(({ logo, label, note, tone }) => (
          <Row
            key={label}
            register="dense"
            className="glass-surface rounded-input"
            leading={
              <Badge
                variant="info"
                appearance="light"
                size="lg"
                shape="circle"
                logo={logo}
                aria-hidden
              />
            }
            title={label}
            description={note}
            trailing={<StatusGlyph status={tone} size="md" />}
          />
        ))}
      </div>
    </div>
  );
}

// Honest depiction of the vouch STRUCTURE — never a fabricated testimonial.
// No invented quote and no real named person (attributing a fake quote to a
// real mentor would be the worst version of the AI tell). It shows what a vouch
// is — a named witness, scoped to a specific project, on the record — and the
// real request affordance, nothing claimed that hasn't happened.
function VouchVisual() {
  return (
    <div className="glass-surface rounded-card p-5">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-medium text-foreground-secondary">
          On the record
        </span>
        <Badge variant="success" appearance="light" size="md">
          Vouch
        </Badge>
      </div>

      <Row
        register="dense"
        className="mt-4 px-0"
        leading={
          <span className="glass-surface grid size-9 shrink-0 place-items-center rounded-full text-foreground-secondary">
            <UserRound className="size-4" strokeWidth={1.8} aria-hidden />
          </span>
        }
        title="A mentor who saw the work"
        description="attests to a specific project — named, scoped, and on the record."
      />

      <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
        <span className="text-[11px] text-foreground-secondary">
          validation a claim can&apos;t fake
        </span>
        <Badge variant="outline" size="lg">
          Request a vouch
        </Badge>
      </div>
    </div>
  );
}

export function LandingSections({
  recordCard,
}: {
  recordCard: ProductRecordCard;
}) {
  const twin = buildProductTwinPreview(recordCard);
  return (
    <div className="relative bg-background">
      {/* ── the shift: why it matters ── */}
      <section className="border-t border-border/60 px-6 py-28 md:px-10 md:py-36">
        <PixelReveal
          className="mx-auto max-w-[820px] text-center"
          durationMs={950}
        >
          <Eyebrow>The problem</Eyebrow>
          <Display size="lg" className="text-balance">
            Learning to build here is lonely — and a one-way ticket out.
          </Display>
          <p className="mx-auto mt-6 max-w-[58ch] text-[16px] leading-relaxed text-foreground-secondary">
            Buffalo&apos;s builders learn on the outside of everything, then
            leave. Events peak for a weekend and go quiet. Nothing turns
            &ldquo;I want to learn and build&rdquo; into a group, a rhythm, and
            a reason to stay — so the talent the city mints goes to bigger
            cities.
          </p>
        </PixelReveal>
      </section>

      {/* ── the record ── */}
      <Band>
        <div>
          <Eyebrow>The record</Eyebrow>
          <Display size="md" className="text-balance">
            One link that explains everything you&apos;ve built.
          </Display>
          <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-foreground-secondary">
            Your record holds the work, the receipts, and who vouched — and
            shows how it changed over time. Send it once; it stays current as
            you keep shipping.
          </p>
          <Button
            asChild
            variant="link"
            className="mt-7"
            rightIcon={<ArrowRight strokeWidth={2} aria-hidden />}
          >
            <Link href="/b/buffalo-projects">See a live record</Link>
          </Button>
        </div>
        <div className="lg:pl-6">
          <RecordCard {...recordCard} variant="standard" defaultOpen />
        </div>
      </Band>

      {/* ── fills itself ── */}
      <Band className="lg:[&>*:first-child]:order-2">
        <div>
          <Eyebrow>Self-filling</Eyebrow>
          <Display size="md" className="text-balance">
            It writes itself from your tools.
          </Display>
          <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-foreground-secondary">
            Connect your terminal, GitHub, and AI tools once. Commits and
            releases aggregate into milestones — idempotent, no duplicates, no
            hand-editing. And it works without GitHub on day one: paste a repo,
            a link, a doc, or a description.
          </p>
        </div>
        <div className="lg:pr-6">
          <SourcesVisual />
        </div>
      </Band>

      {/* ── vouches ── */}
      <Band>
        <div>
          <Eyebrow>On the record</Eyebrow>
          <Display size="md" className="text-balance">
            Proof from the people who saw the work.
          </Display>
          <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-foreground-secondary">
            Ask a mentor or teammate to vouch. It&apos;s attached to the
            project, on the record, from someone who actually watched you build
            — validation a claim can&apos;t fake.
          </p>
        </div>
        <div className="lg:pl-6">
          <VouchVisual />
        </div>
      </Band>

      {/* ── agent-readable ── */}
      <Band className="lg:[&>*:first-child]:order-2">
        <div>
          <Eyebrow>Agent-readable</Eyebrow>
          <Display size="md" className="text-balance">
            Built to be read by AI, too.
          </Display>
          <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-foreground-secondary">
            Every record has a machine-readable twin and an MCP endpoint, so
            your co-pilot can read and write your shipped work — your record,
            legible to the agents that increasingly do the reading.
          </p>
        </div>
        <div className="lg:pr-6">
          <JsonTwin data={twin} endpoint={twin.interfaces.publicJson.url} />
        </div>
      </Band>

      {/* ── the cohort: the engine ── */}
      <Band>
        <div>
          <Eyebrow>The cohort</Eyebrow>
          <Display size="md" className="text-balance">
            A room of 4–6, matched on what you&apos;re building.
          </Display>
          <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-foreground-secondary">
            Paired on what you&apos;re stuck on and what you want to learn next,
            with someone who&apos;s done it in the room every week. Your work
            gets seen, and the cohort connects you to the city&apos;s real
            opportunities — so you keep building, and keep building here. A
            cohort is forming; add your email and we&apos;ll reach out when it
            opens.
          </p>
        </div>
        <div className="lg:pl-6">
          <CohortWaitlistForm />
        </div>
      </Band>

      {/* ── closing CTA ── */}
      <section className="border-t border-border/60 px-6 py-28 text-center md:px-10 md:py-36">
        <PixelReveal className="mx-auto max-w-[760px]" durationMs={950}>
          <Display size="lg" className="text-balance">
            Build it with people, here.
          </Display>
          <p className="mx-auto mt-5 max-w-[52ch] text-[16px] leading-relaxed text-foreground-secondary">
            A cohort is forming in Buffalo. Tell us what you&apos;re building
            and we&apos;ll reach out when it opens. It&apos;s free, and we
            won&apos;t spam you.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Button
              asChild
              size="lg"
              rightIcon={<ArrowRight strokeWidth={2} aria-hidden />}
            >
              <Link href="/how-it-works">Join the next cohort</Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="/b/buffalo-projects">See a live record</Link>
            </Button>
          </div>
        </PixelReveal>
      </section>
    </div>
  );
}
