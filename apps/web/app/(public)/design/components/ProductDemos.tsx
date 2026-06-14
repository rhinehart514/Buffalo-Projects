"use client";

/**
 * /design — routing + record-backing product surfaces, rendered live.
 *
 * These are product components (not bare primitives), shown with honest,
 * minimal sample data: a matched Buffalo opportunity (MatchCard), the
 * provenance-backed readiness meter (ProvenanceReadiness), and the owner's
 * private vouch panel (OwnerVouchPanel). Inputs are representative, never
 * inflated — the gap and the unmet criteria stay visible.
 */

import type { ReactNode } from "react";

import {
  MatchCard,
  OwnerVouchPanel,
  ProvenanceReadiness,
  Surface,
} from "@/components/ui-next";

function DemoLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow-strong">{children}</p>;
}

export function ProductDemos() {
  return (
    <div className="space-y-8">
      {/* ── MatchCard ─────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>MatchCard · one routed opportunity</DemoLabel>
        <div className="max-w-md">
          <MatchCard
            recordUrl="https://buffaloprojects.com/b/maya"
            match={{
              opportunity: {
                id: "ub-hacking-fall",
                title: "UB Hacking — Fall builder cohort",
                org: "University at Buffalo",
                type: "hackathon",
                location: "Buffalo, NY",
                deadline: "2026-09-30",
                lastVerified: "2026-06-12",
                url: "https://ubhacking.com",
              },
              fit: {
                reasons: [
                  "Your civic-signal-map ships a live deployment and README.",
                  "Two of your projects are tagged civic, which this cohort favors.",
                ],
                met: [
                  "Has a public, shipped project",
                  "Based in Western New York",
                ],
                unmet: ["No teammate vouch on the strongest project yet"],
              },
            }}
          />
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          A matched opportunity built around one hero action — apply with your
          record. Beta-framed, freshness-stamped, and the gap is shown honestly
          (neutral, never red).
        </p>
      </div>

      {/* ── ProvenanceReadiness ───────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>ProvenanceReadiness · how much is backed</DemoLabel>
        <Surface variant="solid" radius="xl" padding="md" className="max-w-md">
          <ProvenanceReadiness
            counts={{ total: 12, sourced: 9, dated: 11, witnessed: 2 }}
          />
        </Surface>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Not a profile-completion percentage — it measures the provenance
          behind work entries (sourced, dated, witnessed). The bar stays neutral
          ink until every entry is sourced, then reads blue.
        </p>
      </div>

      {/* ── OwnerVouchPanel ───────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>OwnerVouchPanel · the builder&apos;s private view</DemoLabel>
        <Surface variant="solid" radius="xl" padding="md" className="max-w-xl">
          <OwnerVouchPanel
            vouches={[
              {
                id: "v1",
                status: "completed",
                requestedAt: "2026-05-20",
                completedAt: "2026-05-24",
                authorName: "Alan Soto",
                authorRole: "President, MakeOpenSource",
                relationship: "Mentor",
                contribution:
                  "Watched Maya rebuild the pantry intake flow over three sessions.",
                outcome:
                  "Cut duplicate intake work and clarified volunteer handoff.",
              },
              {
                id: "v2",
                status: "pending",
                requestedAt: "2026-06-10",
                completedAt: null,
                authorName: null,
                authorRole: null,
                relationship: null,
                contribution: null,
                outcome: null,
              },
            ]}
            onRequestVouch={() => {
              // Demo only — the real panel opens a request-vouch link here.
            }}
          />
        </Surface>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Closes the vouch loop for the builder: pending requests and completed
          vouches (who, how they know you, what they witnessed). Owner-only, so
          one honest next step on empty is allowed.
        </p>
      </div>
    </div>
  );
}
