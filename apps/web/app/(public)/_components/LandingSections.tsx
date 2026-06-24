"use client";

import {
  ArrowRight,
  BadgeCheck,
  Github,
  Sparkles,
  Terminal,
  UserRound,
} from "lucide-react";
import { Link } from "next-view-transitions";
import type { ReactNode } from "react";

import { CohortWaitlistForm } from "./CohortWaitlistForm";
import { PixelReveal } from "./PixelReveal";
import {
  buildProductTwinPreview,
  type ProductRecordCard,
} from "./productRecord";

import { JsonTwin, RecordCard } from "@/components/ui-next";

/**
 * LandingSections — the scroll-based body of the landing, below the hero.
 *
 * One idea + one visual per band, oversized type, generous whitespace, dark
 * register — the bar set by the Mobbin references (Linear / Cursor / GitHub /
 * Graphite). Each band materializes through the pixel-reveal transition on
 * scroll, so the whole page shares one pixel idiom with the hero load reveal.
 *
 * Copy is product-true: the self-filling record, auto-population from the
 * builder's own tools, on-the-record vouches, and the agent-readable twin.
 */

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.22em] text-foreground-tertiary">
      {children}
    </p>
  );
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
  const rows = [
    {
      icon: Terminal,
      label: "Terminal · CLI",
      note: "buffalo save",
      tone: "live",
    },
    {
      icon: Github,
      label: "GitHub",
      note: "commits → milestones",
      tone: "live",
    },
    {
      icon: Sparkles,
      label: "AI tools · MCP",
      note: "writing record",
      tone: "building",
    },
  ] as const;
  return (
    <div className="rounded-card border border-border bg-card p-4 shadow-card">
      <div className="mb-3 flex items-center justify-between px-1">
        <span className="text-[12px] font-medium text-foreground-secondary">
          Sources
        </span>
        <span className="text-[11px] text-muted-foreground">
          connected once
        </span>
      </div>
      <div className="flex flex-col gap-2">
        {rows.map(({ icon: Icon, label, note, tone }) => (
          <div
            key={label}
            className="flex items-center gap-3 rounded-xl border border-border bg-muted px-3 py-2.5"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground ring-1 ring-border">
              <Icon className="size-4" strokeWidth={1.8} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-foreground">
                {label}
              </span>
              <span className="block truncate font-mono text-[11px] text-muted-foreground">
                {note}
              </span>
            </span>
            <span
              className={
                tone === "live"
                  ? "size-1.5 rounded-full bg-success"
                  : "size-1.5 rounded-full bg-warning"
              }
            />
          </div>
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
    <div className="rounded-card border border-border bg-card p-5 shadow-card">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-medium text-foreground-secondary">
          On the record
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success">
          <BadgeCheck className="size-3" strokeWidth={2} aria-hidden /> Vouch
        </span>
      </div>

      <div className="mt-4 flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground ring-1 ring-border">
          <UserRound className="size-4" strokeWidth={1.8} aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[13.5px] font-medium text-foreground">
            A mentor who saw the work
          </p>
          <p className="mt-0.5 text-[12px] leading-5 text-muted-foreground">
            attests to a specific project — named, scoped, and on the record.
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
        <span className="font-mono text-[11px] text-muted-foreground">
          validation a claim can&apos;t fake
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-[12px] font-medium text-foreground-secondary">
          Request a vouch
        </span>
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
          <h2 className="text-balance text-[clamp(1.9rem,4vw,3rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-foreground">
            Learning to build here is lonely — and a one-way ticket out.
          </h2>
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
          <h2 className="text-balance text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-foreground">
            One link that explains everything you&apos;ve built.
          </h2>
          <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-foreground-secondary">
            Your record holds the work, the receipts, and who vouched — and
            shows how it changed over time. Send it once; it stays current as
            you keep shipping.
          </p>
          <Link
            href="/b/buffalo-projects"
            className="focus-blue mt-7 inline-flex items-center gap-1.5 text-[14px] font-medium text-foreground transition-colors hover:text-foreground-secondary"
          >
            See a live record
            <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
          </Link>
        </div>
        <div className="lg:pl-6">
          <RecordCard {...recordCard} variant="standard" defaultOpen />
        </div>
      </Band>

      {/* ── fills itself ── */}
      <Band className="lg:[&>*:first-child]:order-2">
        <div>
          <Eyebrow>Self-filling</Eyebrow>
          <h2 className="text-balance text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-foreground">
            It writes itself from your tools.
          </h2>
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
          <h2 className="text-balance text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-foreground">
            Proof from the people who saw the work.
          </h2>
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
          <h2 className="text-balance text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-foreground">
            Built to be read by AI, too.
          </h2>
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
          <h2 className="text-balance text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-foreground">
            A room of 4–6, matched on what you&apos;re building.
          </h2>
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
          <h2 className="text-balance text-[clamp(2rem,4.4vw,3.2rem)] font-semibold leading-[1.03] tracking-[-0.02em] text-foreground">
            Build it with people, here.
          </h2>
          <p className="mx-auto mt-5 max-w-[52ch] text-[16px] leading-relaxed text-foreground-secondary">
            A cohort is forming in Buffalo. Tell us what you&apos;re building
            and we&apos;ll reach out when it opens. It&apos;s free, and we
            won&apos;t spam you.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/how-it-works"
              className="focus-blue inline-flex h-12 items-center gap-2 rounded-xl bg-foreground px-6 text-[15px] font-semibold text-background transition-opacity hover:opacity-90"
            >
              Join the next cohort
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
            </Link>
            <Link
              href="/b/buffalo-projects"
              className="focus-blue inline-flex h-12 items-center gap-2 rounded-xl border border-border px-6 text-[15px] font-medium text-foreground transition-colors hover:border-border-hover"
            >
              See a live record
            </Link>
          </div>
        </PixelReveal>
      </section>
    </div>
  );
}
