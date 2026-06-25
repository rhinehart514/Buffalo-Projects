"use client";

/**
 * /design — the four sanctioned gestures, rendered as the motion proof.
 *
 * A human can watch each one here: CATCH, CONTINUITY, REVEAL, PRESENCE. Each
 * demo runs only on an explicit trigger (a real interaction) — nothing loops,
 * nothing pulses, matching the doctrine the gestures encode. Everything is
 * driven through the shared exports so this page can't drift from what ships.
 */

import { MotionConfig, m, useReducedMotion } from "framer-motion";
import { type ReactNode, useId, useState } from "react";

import {
  CatchItem,
  CatchList,
  PresenceFlash,
  Reveal,
  RevealItem,
  RevealStat,
  ThroughLine,
  TrustMarker,
} from "@/components/motion";
import { Button } from "@/components/ui-next";
import { AmbientField } from "@/components/visual/AmbientField";
import { ArrowUpRight, Check, FileText, Github, Link2, Loader2 } from "@/icons";
import { spin } from "@/lib/animations";
import { vtProject } from "@/lib/continuity";

// ─── CATCH ─────────────────────────────────────────────────────────────────

type CaughtRow = {
  id: number;
  title: string;
  source: "github" | "doc" | "link";
};

const CATCH_SAMPLES: Omit<CaughtRow, "id">[] = [
  { title: "buffalo-projects-tools", source: "github" },
  { title: "LoRa soil-sensor mesh — six nodes reporting", source: "doc" },
  { title: "buffaloprojects.com", source: "link" },
];

const SOURCE_ICON = { github: Github, doc: FileText, link: Link2 } as const;

function CatchDemo() {
  const [rows, setRows] = useState<CaughtRow[]>([]);
  const [n, setN] = useState(0);

  const addOne = () => {
    const sample =
      CATCH_SAMPLES[rows.length % CATCH_SAMPLES.length] ?? CATCH_SAMPLES[0]!;
    setRows((cur) => [...cur, { id: n, ...sample }]);
    setN((x) => x + 1);
  };

  return (
    <DemoCard
      title="Catch"
      caption="Work enters the record, lands, and settles with weight. The trust marker confirms blue, then rests neutral. The signature gesture — relief, not celebration."
      action={
        <div className="flex gap-2">
          <Button variant="primary" size="xs" onClick={addOne}>
            Add work
          </Button>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => setRows([])}
            disabled={rows.length === 0}
          >
            Clear
          </Button>
        </div>
      }
    >
      {rows.length === 0 ? (
        <p className="px-1 py-6 text-center text-xs text-foreground-tertiary">
          Add work to watch it land and settle.
        </p>
      ) : (
        <CatchList as="ul" className="flex flex-col divide-y divide-border">
          {rows.map((row) => {
            const Icon = SOURCE_ICON[row.source];
            return (
              <CatchItem
                key={row.id}
                as="li"
                className="flex items-center gap-2.5 py-2.5 first:pt-0"
              >
                <TrustMarker>
                  <Icon className="size-4" strokeWidth={1.8} />
                </TrustMarker>
                <span className="truncate text-[13.5px] font-medium text-foreground">
                  {row.title}
                </span>
                <Check
                  className="ml-auto size-3.5 shrink-0 text-success"
                  strokeWidth={2.4}
                  aria-hidden
                />
              </CatchItem>
            );
          })}
        </CatchList>
      )}
    </DemoCard>
  );
}

// ─── CONTINUITY ──────────────────────────────────────────────────────────────

function ContinuityDemo() {
  const [expanded, setExpanded] = useState(false);
  const reduce = useReducedMotion() ?? false;
  const name = vtProject("design-demo");

  // Same-document morph: the card grows into a detail panel and back. The
  // element keeps its viewTransitionName across both states, so the browser
  // pairs old → new and morphs instead of cutting. (Live navigations use the
  // same name on a card and the destination hero across two pages.)
  const toggle = () => {
    if (reduce || typeof document === "undefined") {
      setExpanded((v) => !v);
      return;
    }
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => unknown;
    };
    if (typeof doc.startViewTransition === "function") {
      doc.startViewTransition(() => setExpanded((v) => !v));
    } else {
      setExpanded((v) => !v);
    }
  };

  return (
    <DemoCard
      title="Continuity"
      caption="Moving between surfaces, the project element persists and morphs — never reloads. Nothing is lost. Driven by one shared viewTransitionName on both states."
      action={
        <Button variant="secondary" size="xs" onClick={toggle}>
          {expanded ? "Collapse" : "Open project"}
        </Button>
      }
    >
      <div className="min-h-[120px]">
        {expanded ? (
          <article
            style={{ viewTransitionName: name }}
            className="rounded-card border border-border-strong bg-card p-4"
          >
            <p className="text-sm font-semibold text-foreground">
              Soil-sensor mesh
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-foreground-secondary">
              Six LoRa nodes reporting moisture in real time across a community
              garden. The same element you tapped grew into this — it did not
              reload.
            </p>
            <p className="mt-3 font-mono text-[11px] text-foreground-tertiary">
              vt-project-design-demo
            </p>
          </article>
        ) : (
          <button
            type="button"
            onClick={toggle}
            style={{ viewTransitionName: name }}
            className="focus-blue block w-full rounded-card border border-border bg-card p-3 text-left transition-colors hover:border-border-strong"
          >
            <p className="text-sm font-medium text-foreground">
              Soil-sensor mesh
            </p>
            <p className="mt-0.5 text-xs text-foreground-tertiary">
              Open to morph this card into its detail.
            </p>
          </button>
        )}
      </div>
    </DemoCard>
  );
}

// ─── REVEAL ──────────────────────────────────────────────────────────────────

function RevealDemo() {
  const [runId, setRunId] = useState(0);

  return (
    <DemoCard
      title="Reveal"
      caption="Scattered pieces resolve into one record. Stats settle straight to their TRUE value — never counting up. The through-line lands last; one blue underline draws once. Pride, being seen."
      action={
        <Button
          variant="secondary"
          size="xs"
          onClick={() => setRunId((x) => x + 1)}
        >
          Replay
        </Button>
      }
    >
      <Reveal key={runId} stagger={0.1} delay={0.05}>
        <div className="grid grid-cols-3 gap-3">
          <RevealStat value="12" label="projects" />
          <RevealStat value="48" label="milestones" />
          <RevealStat value="3" label="vouches" />
        </div>
        <ThroughLine className="mt-5">
          <p className="text-sm font-medium text-foreground">
            A builder shipping steadily across hardware and the web.
          </p>
        </ThroughLine>
      </Reveal>
    </DemoCard>
  );
}

// ─── PRESENCE ────────────────────────────────────────────────────────────────

function PresenceDemo() {
  const [writes, setWrites] = useState(0);

  return (
    <DemoCard
      title="Presence"
      caption="A low, living, honest sign the ecosystem is awake — driven by REAL activity, never faked. A single blue settle on a real write, never a pulse. (The field's intensity is the ambient half.)"
      action={
        <Button
          variant="primary"
          size="xs"
          onClick={() => setWrites((x) => x + 1)}
        >
          Simulate a real write
        </Button>
      }
    >
      <div className="relative h-[110px] overflow-hidden rounded-card border border-border">
        {/* Ambient half: intensity scales with real cadence. flashKey fires the
            one-shot blue settle each time a write lands. */}
        <AmbientField intensity={0.4} flashKey={writes || null} />
        <div className="relative flex h-full items-center justify-center">
          <span className="inline-flex items-center gap-2 text-xs text-foreground-secondary">
            <span className="relative inline-flex size-2">
              <span className="absolute inset-0 rounded-full bg-success/40" />
              <PresenceFlash flashKey={writes || null} className="size-2" />
            </span>
            {writes === 0
              ? "Awake. Waiting for real activity."
              : `${writes} write${writes === 1 ? "" : "s"} landed`}
          </span>
        </div>
      </div>
    </DemoCard>
  );
}

// ─── Isolated REVEAL parts (RevealItem · ThroughLine) ────────────────────────

function RevealPartsDemo() {
  const [runId, setRunId] = useState(0);
  return (
    <DemoCard
      title="Reveal · parts"
      caption="The reveal exports in isolation: plain RevealItem pieces resolving in, then a standalone ThroughLine whose single blue underline draws once and rests."
      action={
        <Button
          variant="secondary"
          size="xs"
          onClick={() => setRunId((x) => x + 1)}
        >
          Replay
        </Button>
      }
    >
      <Reveal key={runId} stagger={0.1} delay={0.05}>
        <div className="space-y-1.5">
          <RevealItem className="rounded-control border border-border bg-card px-3 py-2 text-[13px] text-foreground">
            A pasted repo
          </RevealItem>
          <RevealItem className="rounded-control border border-border bg-card px-3 py-2 text-[13px] text-foreground">
            A mentor&apos;s vouch
          </RevealItem>
          <RevealItem className="rounded-control border border-border bg-card px-3 py-2 text-[13px] text-foreground">
            A live deployment
          </RevealItem>
        </div>
        <ThroughLine className="mt-5">
          <p className="text-sm font-medium text-foreground">
            One builder, shipping across the stack.
          </p>
        </ThroughLine>
      </Reveal>
    </DemoCard>
  );
}

// ─── Sanctioned spin (genuine blocking work only) ────────────────────────────

function SanctionedSpinDemo() {
  const reduce = useReducedMotion() ?? false;
  return (
    <DemoCard
      title="Spin · sanctioned loop"
      caption="One of the three loops the doctrine allows: a spinner for GENUINE, deterministic blocking work only. Reduced motion holds it still. (The other two — the skeleton single-sweep and AmbientField/landing ambient — are shown elsewhere on this page.)"
      action={null}
    >
      <div className="flex items-center justify-center gap-2 py-3 text-xs text-foreground-secondary">
        <m.span
          variants={spin}
          animate={reduce ? undefined : "animate"}
          className="inline-flex text-foreground-tertiary"
        >
          <Loader2 className="size-4" aria-hidden />
        </m.span>
        Reading your repository…
      </div>
    </DemoCard>
  );
}

// ─── Cross-link to the WOW-register synthesis preview ─────────────────────────

function SynthesisCrossLink() {
  return (
    <a
      href="/design/synthesis"
      className="focus-blue group flex items-center justify-between gap-4 rounded-shell border border-border bg-card/40 p-4 transition-colors hover:border-border-strong sm:p-5"
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">
          The synthesis session — WOW-register preview
        </p>
        <p className="mt-1 max-w-[60ch] text-xs leading-relaxed text-foreground-secondary">
          These four gestures compose the onboarding reveal. Watch the full
          choreography at both widths and densities on the dedicated preview
          harness (no LLM calls — a critique surface).
        </p>
      </div>
      <ArrowUpRight
        aria-hidden
        className="size-4 shrink-0 text-foreground-tertiary transition-colors group-hover:text-foreground"
      />
    </a>
  );
}

// ─── Shared demo frame ───────────────────────────────────────────────────────

function DemoCard({
  title,
  caption,
  action,
  children,
}: {
  title: string;
  caption: string;
  action: ReactNode;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="rounded-shell border border-border bg-card/40 p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 id={headingId} className="text-sm font-semibold text-foreground">
            {title}
          </h3>
          <p className="mt-1 max-w-[52ch] text-xs leading-relaxed text-foreground-secondary">
            {caption}
          </p>
        </div>
        <div className="shrink-0">{action}</div>
      </div>
      <div className="mt-4 rounded-card border border-border bg-card p-3">
        {children}
      </div>
    </section>
  );
}

export function GestureDemos() {
  const [reduced, setReduced] = useState(false);

  return (
    <div className="space-y-5">
      <p className="max-w-[65ch] text-sm leading-relaxed text-foreground-secondary">
        Four gestures, and only four. Each ties to a real state change, runs
        once per trigger, and settles — the product&apos;s whole feeling is{" "}
        <em>caught, at rest, seen</em>, never confetti. They are composed from
        the intent tokens above, so timing here is the timing that ships.
      </p>

      <div className="flex items-center justify-between gap-4 rounded-card border border-border bg-card/40 px-3 py-2">
        <p className="text-xs text-foreground-secondary">
          Preview reduced motion{" "}
          <span className="text-foreground-tertiary">
            (scoped to these demos — not your OS)
          </span>
        </p>
        <Button
          variant={reduced ? "primary" : "secondary"}
          size="xs"
          aria-pressed={reduced}
          onClick={() => setReduced((v) => !v)}
        >
          {reduced ? "Reduced: on" : "Reduced: off"}
        </Button>
      </div>

      <MotionConfig reducedMotion={reduced ? "always" : "user"}>
        <div className="grid gap-4 lg:grid-cols-2">
          <CatchDemo />
          <RevealDemo />
          <ContinuityDemo />
          <PresenceDemo />
          <RevealPartsDemo />
          <SanctionedSpinDemo />
        </div>
      </MotionConfig>

      <SynthesisCrossLink />
    </div>
  );
}
