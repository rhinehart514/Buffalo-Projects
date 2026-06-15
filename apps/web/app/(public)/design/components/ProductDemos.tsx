"use client";

/**
 * /design — routing + record-backing product surfaces, rendered live.
 *
 * These are product components (not bare primitives), shown with honest,
 * minimal sample data: a matched Buffalo opportunity (MatchCard), provenance
 * recognition (ProvenanceReadiness), the work-velocity heatmap (VelocityGraph),
 * the share/send surface (SendKit), a trust gap (TrustGapCard), a public proof
 * timeline (PublicProofTimeline), and the owner's private vouch panel
 * (OwnerVouchPanel). Inputs are representative, never inflated — the gap and
 * the unmet criteria stay visible.
 */

import type { ReactNode } from "react";

import {
  DefaultSendKitActions,
  MatchCard,
  OwnerVouchPanel,
  ProvenanceReadiness,
  PublicProofTimeline,
  SendKit,
  Surface,
  TrustGapCard,
  VelocityGraph,
  type VelocityDay,
} from "@/components/ui-next";

function DemoLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow-strong">{children}</p>;
}

/**
 * Honest sample cadence — eight weeks of real-looking shipping with quiet
 * stretches and a few busy days. Enough active days that the graph reads as a
 * true rhythm (never a wall of empty squares).
 */
function sampleVelocity(): VelocityDay[] {
  // Deterministic so the showcase doesn't churn; a plausible builder cadence.
  const counts = [
    0, 1, 0, 0, 2, 1, 0, 0, 0, 3, 0, 1, 0, 0, 1, 0, 0, 4, 2, 0, 0, 1, 0, 0, 0,
    2, 1, 0, 0, 0, 1, 0, 5, 1, 0, 0, 0, 2, 0, 0, 1, 0, 0, 3, 0, 1, 0, 0, 2, 0,
    0, 1, 0, 0, 4, 1,
  ];
  const start = new Date(Date.UTC(2026, 3, 20));
  return counts.map((count, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    return { date: d.toISOString().slice(0, 10), count };
  });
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
          Not a profile-completion percentage and not a quality score — warm
          recognition of provenance (sourced, dated, witnessed). No meter, no
          fill bar. A single rationed blue check appears only once every entry
          is sourced, an earned state.
        </p>
      </div>

      {/* ── VelocityGraph ─────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>VelocityGraph · work cadence over time</DemoLabel>
        <Surface variant="solid" radius="xl" padding="md" className="max-w-xl">
          <VelocityGraph
            data={sampleVelocity()}
            caption="Work logged over the last eight weeks"
            size="md"
            intensity="absolute"
            showMonths
            showWeekdays
          />
        </Surface>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          A flat contribution heatmap — time is the spine. Gated on a real
          cadence (≥5 active days) so a sparse record never leads with empty
          squares. No glow, no motion; hover/focus is a quiet ring, never a
          scale bounce.
        </p>
      </div>

      {/* ── SendKit ───────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>SendKit · prepared to share</DemoLabel>
        <div className="max-w-xl">
          <SendKit
            audience="A UB Hacking organizer"
            strongestLink="buffaloprojects.com/b/maya/civic-signal-map"
            snippet="Built a live civic-signal map for Buffalo — deployed, sourced, and witnessed by a MakeOpenSource mentor."
            vouchAsk="Ask Alan to confirm the pantry-intake rebuild."
            signalToWatch="Whether they open the record link (not just reply)."
            primaryAction={<DefaultSendKitActions />}
          />
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          The share surface — strongest link, a ready snippet, and the one
          signal worth watching. Assembled from the record, never invented.
        </p>
      </div>

      {/* ── TrustGapCard ──────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>TrustGapCard · one honest gap to repair</DemoLabel>
        <div className="max-w-xl">
          <TrustGapCard
            title="Strongest project has no source link"
            severity="warning"
            gap="Your civic-signal map is described but has no repo, live URL, or doc attached."
            whyItMatters="A reviewer can't inspect the work — the claim stands on its own without evidence behind it."
            reviewerImpact="Most reviewers skip claims they can't verify in one click."
          />
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Names a real gap and why it matters — never a judgment of the work
          itself, never a score. One thing to fix, stated plainly.
        </p>
      </div>

      {/* ── PublicProofTimeline ───────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>PublicProofTimeline · the inspectable path</DemoLabel>
        <div className="max-w-xl">
          <PublicProofTimeline
            strongestArtifact="Live deployment at civic-signal-map.vercel.app, backed by a public repo and README."
            milestones={[
              {
                id: "m1",
                title: "Shipped the first live map view",
                description:
                  "Wired Buffalo open-data feeds into a single readable map.",
                date: "Apr 28",
              },
              {
                id: "m2",
                title: "Rebuilt the pantry-intake flow",
                description:
                  "Cut duplicate intake work after three mentor sessions.",
                date: "May 24",
              },
            ]}
            evidence={[
              {
                id: "e1",
                title: "civic-signal-map",
                sourceType: "GitHub",
                description: "Public repo · 41 commits · README.",
                state: "verified",
                freshness: "Updated 2 days ago",
              },
              {
                id: "e2",
                title: "Live deployment",
                sourceType: "Live URL",
                description: "civic-signal-map.vercel.app",
                state: "verified",
                freshness: "Checked today",
              },
            ]}
            questions={[
              {
                id: "q1",
                question: "What data sources feed the map?",
                answer: "Buffalo OpenData plus two civic RSS feeds.",
                state: "answered",
              },
            ]}
          />
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          The reviewer-facing path — strongest artifact, milestones, sources,
          and answered questions in one inspectable order.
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
