"use client";

/**
 * /design — the Row engine + RowGroup, rendered live.
 *
 * The base `Row` is shown in both registers (calm / dense) over its slots
 * (leading · id · title · meta · trailing). Then the eight product presets
 * are rendered with honest sample data — each is a thin arrangement of the
 * same engine. `RowGroup` wraps a dense stack in a collapsible header.
 */

import {
  ExternalLink,
  GitBranch,
  GitCommit,
  Plug,
  ShieldCheck,
} from "lucide-react";
import type { ReactNode } from "react";

import {
  ActionItemRow,
  ActivityRow,
  Badge,
  EvidenceRow,
  MilestoneRow,
  OpportunityRow,
  ProjectRow,
  Row,
  RowGroup,
  SignalNextAction,
  SourceHealthRow,
  Surface,
} from "@/components/ui-next";

function DemoLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow-strong">{children}</p>;
}

export function ListDemos() {
  return (
    <div className="space-y-8">
      {/* ── The base Row engine, both registers ───────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>Row engine · calm register</DemoLabel>
        <Surface variant="solid" radius="xl" padding="sm" className="max-w-3xl">
          <Row
            register="calm"
            title="Shipped the public record JSON twin"
            description="Machine-readable record now served at /b/[handle]/json."
            meta="Jun 12"
          />
          <Row
            register="calm"
            title="Wired GitHub OAuth into the join flow"
            description="Repos convert to projects on first connect."
            meta="Jun 9"
          />
        </Surface>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Calm (Read.cv): a dated entry, whitespace as the separator, no card or
          border. The title leads, metadata sits right.
        </p>
      </div>

      <div className="space-y-3">
        <DemoLabel>Row engine · dense register</DemoLabel>
        <Surface variant="solid" radius="xl" padding="sm" className="max-w-3xl">
          <Row
            register="dense"
            leading={
              <span className="flex size-8 items-center justify-center rounded-control border border-border text-foreground-secondary [&_svg]:size-4">
                <GitCommit aria-hidden />
              </span>
            }
            id="a1f9c2e"
            title="Add streamable-HTTP transport to the MCP server"
            chips={
              <Badge variant="success" appearance="light" size="sm">
                merged
              </Badge>
            }
            meta="2h ago"
            interactive
          />
          <Row
            register="dense"
            leading={
              <span className="flex size-8 items-center justify-center rounded-control border border-border text-foreground-secondary [&_svg]:size-4">
                <GitCommit aria-hidden />
              </span>
            }
            id="7b3d0a4"
            title="Reconcile the Row primitive onto one engine"
            chips={
              <Badge variant="warning" appearance="light" size="sm">
                in review
              </Badge>
            }
            meta="1d ago"
            interactive
          />
        </Surface>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Dense (Linear): leading glyph + mono id + title + inline chips +
          trailing meta, flush, with a hover band. Both registers are the same
          engine — only the recipe variant changes.
        </p>
      </div>

      {/* ── RowGroup ──────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>RowGroup · collapsible dense list</DemoLabel>
        <Surface variant="solid" radius="xl" padding="sm" className="max-w-3xl">
          <RowGroup label="Connected sources" count={2}>
            <SourceHealthRow
              icon={<GitBranch aria-hidden />}
              title="GitHub"
              description="Contributes commits, README, and deployment links."
              state="contributing"
              contribution="3 projects"
            />
            <SourceHealthRow
              icon={<ExternalLink aria-hidden />}
              title="Live URL"
              description="Last fetch failed — repair permissions to keep it fresh."
              state="permission-issue"
              contribution="Action needed"
            />
          </RowGroup>
        </Surface>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          A label + count + chevron header that folds a stack of Rows open and
          shut. Calm open/close, keyboard-accessible, instant under
          reduced-motion. Distinct from Section, which is a page band.
        </p>
      </div>

      {/* ── The eight presets ─────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>Presets · proof workspace</DemoLabel>
        <Surface variant="solid" radius="xl" padding="sm" className="max-w-3xl">
          <ProjectRow
            title="Civic signal map for neighborhood grants"
            claim="Maps grant eligibility, documentation gaps, and reviewer-ready claims."
            readiness="needs-evidence"
            evidenceCount={3}
            updatedAt="2h ago"
          />
          <EvidenceRow
            icon={<GitBranch aria-hidden />}
            sourceType="Repository"
            title="github.com/maya/civic-signal-map"
            description="README, commits, and live deployment detected."
            state="verified"
            freshness="Fresh"
          />
          <SourceHealthRow
            icon={<Plug aria-hidden />}
            title="GitHub"
            description="Repository source contributes commits and deployment links."
            state="contributing"
            contribution="3 projects"
          />
          <SignalNextAction
            title="Reviewer opened the project twice but didn't click the repo"
            description="Move the strongest source above the fold and draft a shorter send note."
            signal="viewed"
            actionLabel="Draft send"
          />
        </Surface>
      </div>

      <div className="space-y-3">
        <DemoLabel>
          Presets · activity, actions, milestones, opportunities
        </DemoLabel>
        <Surface variant="solid" radius="xl" padding="sm" className="max-w-3xl">
          <ActivityRow
            type="commit"
            icon={<GitCommit aria-hidden className="size-4" />}
            title="Pushed 4 commits to civic-signal-map"
            subtitle="Refined the eligibility matcher"
            timestamp="2h ago"
          />
          <ActivityRow
            type="vouch"
            icon={<ShieldCheck aria-hidden className="size-4" />}
            title="Mentor vouched for the pantry redesign"
            subtitle="Alan Soto · MakeOpenSource"
            timestamp="1d ago"
          />
          <ActionItemRow
            label="Connect a source to back your claims"
            description="GitHub, a live URL, or the CLI."
          />
          <ActionItemRow label="Send your record to a mentor" completed />
          <MilestoneRow
            week={1}
            shipped="Published the first public project"
            learned="A claim needs an inspectable source before it counts."
            date="Jun 1"
            animated={false}
          />
          <OpportunityRow
            title="UB Hacking — Fall cohort"
            meta="Hackathon · University at Buffalo · deadline Sep 30"
            tags={["typescript", "firebase", "civic"]}
          />
        </Surface>
      </div>
    </div>
  );
}
