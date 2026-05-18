import type { Meta, StoryObj } from "@storybook/react";
import { ExternalLink, GitBranch, Send, ShieldCheck } from "lucide-react";

import { Button } from "./Button";
import {
  EvidenceRail,
  ProjectClaimHeader,
  ProofTimeline,
} from "./ProjectProofWorkspace";

const meta: Meta = {
  title: "ui-next/Project Proof Workspace",
  parameters: {
    layout: "padded",
  },
};

export default meta;

type Story = StoryObj;

export const DetailWorkspacePrimitives: Story = {
  render: () => (
    <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <ProjectClaimHeader
          title="Civic signal map for neighborhood grants"
          claim="Maps eligibility, documentation gaps, and reviewer-ready claims for local organizations."
          owner="Maya Chen"
          visibility="link-only"
          readiness="needs-proof"
          evidenceCount={7}
          updatedAt="2h ago"
          strongestArtifact="Live map used in a neighborhood grant review packet."
          primaryAction={
            <Button size="sm" rightIcon={<Send aria-hidden />}>
              Draft send
            </Button>
          }
          secondaryAction={
            <Button size="sm" variant="secondary">
              Open public page
            </Button>
          }
        />
        <ProofTimeline
          strongestArtifact="Live map used in a neighborhood grant review packet."
          milestones={[
            {
              id: "prototype",
              title: "Prototype shipped",
              description: "Built first eligibility map from public data.",
              date: "Feb 12",
            },
            {
              id: "pilot",
              title: "Organizer tested",
              description: "Field note confirms real review workflow.",
              date: "Mar 03",
            },
          ]}
          evidence={[
            {
              id: "repo",
              sourceType: "Repository",
              title: "github.com/maya/civic-signal-map",
              description: "README, commits, and live deployment detected.",
              state: "verified",
              freshness: "Fresh",
              icon: <GitBranch aria-hidden />,
            },
            {
              id: "vouch",
              sourceType: "Vouch",
              title: "Professor review",
              description: "Private until Maya approves visibility.",
              state: "private",
              freshness: "Private",
              icon: <ShieldCheck aria-hidden />,
            },
          ]}
          questions={[
            {
              id: "role",
              question: "What exactly was Maya responsible for?",
              answer: "Mapping, interface, and grant packet structure.",
              state: "answered",
            },
            {
              id: "outcome",
              question: "Where is the outcome source?",
              state: "open",
            },
          ]}
        />
      </div>
      <EvidenceRail
        evidenceCount={7}
        verifiedCount={4}
        privateCount={1}
        missingCount={1}
        weakCount={1}
        freshness="Repository checked 2h ago"
        sourceHealth="missing"
        nextAction={
          <Button
            className="mt-4 w-full"
            size="sm"
            rightIcon={<ExternalLink aria-hidden />}
          >
            Inspect missing source
          </Button>
        }
      />
    </div>
  ),
};
