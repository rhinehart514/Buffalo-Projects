import type { Story } from "@ladle/react";
import {
  ExternalLink,
  FileWarning,
  GitBranch,
  ShieldCheck,
} from "lucide-react";

import {
  EvidenceRow,
  ProjectRow,
  SignalNextAction,
  SourceHealthRow,
  Surface,
} from ".";

export const ProofWorkspaceRows: Story = () => (
  <Surface variant="solid" radius="xl" padding="sm" className="max-w-3xl">
    <ProjectRow
      title="Civic signal map for neighborhood grants"
      claim="Maps grant eligibility, documentation gaps, and reviewer-ready claims."
      readiness="needs-evidence"
      evidenceCount={3}
      updatedAt="2h ago"
    />
    <ProjectRow
      title="Campus pantry intake redesign"
      claim="Reduced duplicate intake work and clarified volunteer handoff."
      readiness="ready"
      evidenceCount={5}
      updatedAt="1d ago"
    />
    <EvidenceRow
      icon={<GitBranch aria-hidden />}
      sourceType="Repository"
      title="github.com/maya/civic-signal-map"
      description="README, commits, and live deployment detected."
      state="verified"
      freshness="Fresh"
    />
    <EvidenceRow
      icon={<FileWarning aria-hidden />}
      sourceType="Outcome"
      title="11 neighborhood groups used the map"
      description="Claim is useful, but needs an inspectable source before send."
      state="missing-source"
      freshness="Needs repair"
    />
  </Surface>
);

export const SourceAndSignalRows: Story = () => (
  <Surface variant="solid" radius="xl" padding="sm" className="max-w-3xl">
    <SourceHealthRow
      icon={<GitBranch aria-hidden />}
      title="GitHub"
      description="Repository source contributes commits, README, and deployment links."
      state="contributing"
      contribution="3 projects"
    />
    <SourceHealthRow
      icon={<ExternalLink aria-hidden />}
      title="Live URL"
      description="Last fetch failed. Keep prior evidence visible and repair permissions."
      state="permission-issue"
      contribution="Action needed"
    />
    <SignalNextAction
      title="Reviewer opened the project twice but did not click the repo"
      description="Move the strongest work source above the fold and draft a shorter send note."
      signal="viewed"
      actionLabel="Draft send"
    />
    <SignalNextAction
      title="Mentor asked for source behind the outcome claim"
      description="Attach the organizer note before sending the public work record again."
      signal="asked"
      actionLabel="Fix gap"
    />
  </Surface>
);

export const DenseRows: Story = () => (
  <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
    <ProofWorkspaceRows />
    <SourceAndSignalRows />
  </div>
);
