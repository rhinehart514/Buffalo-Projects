"use client";

/**
 * /design — RecordCard, the keystone object, rendered as live proof.
 *
 * This is the one shared project/evidence object four surfaces inherit (the
 * public record, the hub, the landing composer, the project page). The bar
 * judges this on render, not on a type list — so every variant and every state
 * in the matrix is mounted here with honest, minimal sample data (no inflated
 * counts, no fake covers that can't load).
 *
 * Tab through to see the ONE focus-ring law: a single rationed-blue `--ring`
 * lands on the tile, the disclosure toggle, and the evidence links alike.
 */

import { useState, type ReactNode } from "react";

import {
  Bento,
  RecordCard,
  type RecordEvidenceEntry,
  type RecordCardMode,
} from "@/components/ui-next";

function DemoLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow-strong">{children}</p>;
}

// Honest sample evidence — artifact-agnostic on purpose (a commit, a release,
// a doc, a named witness) so non-code work renders with equal weight.
const SAMPLE_EVIDENCE: RecordEvidenceEntry[] = [
  {
    id: "e1",
    kind: "release",
    title: "Shipped v0.4 — public record pages",
    detail: "Server-rendered /b/[handle] with the JSON twin.",
    date: "2d ago",
    provenance: "you · GitHub",
    href: "#",
  },
  {
    id: "e2",
    kind: "commit",
    title: "Wire expand-in-place disclosure",
    date: "4d ago",
    provenance: "your agent · MCP",
    href: "#",
  },
  {
    id: "e3",
    kind: "witness",
    title: "Reviewed the synthesis flow end to end",
    detail: "Confirmed the reveal lands before the account gate.",
    date: "Mar 25",
    provenance: "A. Soto · vouch",
  },
];

const SAMPLE_PROVENANCE = {
  owner: "Jacob Rhinehart",
  source: "GitHub",
};

/** Featured monumental — the one focal a surface owns. */
function FeaturedDemo() {
  const [mode, setMode] = useState<RecordCardMode>("preview");
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <DemoLabel>featured · the one monumental focal</DemoLabel>
        <button
          type="button"
          onClick={() => setMode((m) => (m === "tend" ? "preview" : "tend"))}
          className="focus-blue rounded-control px-2 py-1 text-[12px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
        >
          mode: {mode}
        </button>
      </div>
      <Bento>
        <RecordCard
          variant="featured"
          title="Buffalo Projects"
          claim="A self-filling work record a builder can send — and that an AI agent can read and write."
          provenance={SAMPLE_PROVENANCE}
          skills={["Next.js", "React 19", "MCP", "Design systems"]}
          status={["live", "agent-active"]}
          lastShipped="Shipped 2d ago"
          evidence={SAMPLE_EVIDENCE}
          evidenceCount={12}
          mode={mode}
          defaultOpen
          viewTransitionName="vt-project-demo-featured"
          tendBody={
            mode === "tend" ? (
              <p className="text-[13px] leading-6 text-foreground-secondary">
                Tend-mode editor body slots in here — the caller injects the
                edit affordances; the object stays one thing.
              </p>
            ) : undefined
          }
        />
      </Bento>
    </div>
  );
}

/** Standard + compact + embedded, side by side in a real bento. */
function VariantsDemo() {
  return (
    <div className="space-y-3">
      <DemoLabel>standard · compact-row · embedded</DemoLabel>
      <Bento>
        <RecordCard
          variant="standard"
          interactive
          title="Self-filling record sync"
          claim="Commits and releases aggregate as milestones, idempotent, no duplicates."
          provenance={SAMPLE_PROVENANCE}
          status={["public"]}
          lastShipped="Updated 5d ago"
          evidence={SAMPLE_EVIDENCE.slice(0, 2)}
          evidenceCount={6}
        />
        <RecordCard
          variant="standard"
          interactive
          title="Agent-readable JSON twin"
          claim="A machine-readable endpoint your co-pilot can read and write."
          provenance={{ owner: "Jacob Rhinehart", source: "MCP" }}
          status={["agent-active", "link-only"]}
          evidenceCount={3}
        />
        <RecordCard
          variant="compact-row"
          title="GitHub OAuth connect"
          claim="Connect once; the record fills itself."
          status={["public"]}
          lastShipped="1w ago"
        />
        <RecordCard
          variant="compact-row"
          title="CLI: buffalo log"
          claim="Log a milestone from the terminal."
          status={["private"]}
          lastShipped="2w ago"
        />
      </Bento>
    </div>
  );
}

/** The full state matrix — every state mounted, not described. */
function StateMatrixDemo() {
  return (
    <div className="space-y-3">
      <DemoLabel>
        state matrix · rest / interactive / disabled / loading / empty / error
      </DemoLabel>
      <p className="max-w-[68ch] text-[13px] leading-relaxed text-foreground-secondary">
        Hover and tab the interactive tile to see the lift, the rationed-blue
        focus ring, and the momentary active press — all settling, never
        looping, all reduced-motion-guarded. Disabled recedes without changing
        hue; loading reserves the shape; empty and error are honest, never
        broken boxes.
      </p>
      <Bento>
        {/* rest */}
        <RecordCard
          variant="standard"
          title="Rest"
          claim="The calm default. No motion until the pointer or keyboard arrives."
          status={["public"]}
          lastShipped="3d ago"
        />
        {/* hover / focus / active — the interactive tile */}
        <RecordCard
          variant="standard"
          interactive
          title="Hover · focus · active"
          claim="Lifts on hover, rings on focus, depresses on press — then settles."
          status={["live"]}
          evidenceCount={4}
          evidence={SAMPLE_EVIDENCE.slice(0, 1)}
        />
        {/* disabled */}
        <RecordCard
          variant="standard"
          interactive
          disabled
          title="Disabled"
          claim="Recedes to 55% and stops responding — no hue shift, no lift."
          status={["private"]}
        />
        {/* loading */}
        <RecordCard variant="standard" loading title="Loading" />
        {/* empty — caller owns the honest invitation */}
        <RecordCard
          variant="standard"
          title="Empty"
          empty={
            <div className="flex flex-col gap-1">
              <p className="text-[14px] font-semibold text-foreground">
                No work here yet
              </p>
              <p className="text-[13px] leading-6 text-foreground-secondary">
                The caller passes its own monumental invitation — never system
                filler.
              </p>
            </div>
          }
        />
        {/* error — a source/cover that failed to fetch */}
        <RecordCard
          variant="standard"
          title="Source unreachable"
          error="We couldn't reach this source. It stays listed so the record never silently drops work."
        />
      </Bento>
    </div>
  );
}

export function RecordCardDemos() {
  return (
    <div className="space-y-10">
      <FeaturedDemo />
      <VariantsDemo />
      <StateMatrixDemo />
    </div>
  );
}
