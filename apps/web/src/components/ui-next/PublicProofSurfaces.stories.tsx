import type { Meta, StoryObj } from "@storybook/react";
import { GitBranch, Send, ShieldCheck } from "lucide-react";

import { Button } from "./Button";
import {
  FeaturedProjectProof,
  PublicProjectHero,
  PublicProofTimeline,
  VouchBlock,
} from "./PublicProofSurfaces";

const meta: Meta = {
  title: "ui-next/Public Proof Surfaces",
  parameters: {
    layout: "padded",
  },
};

export default meta;

type Story = StoryObj;

export const ReviewerPageSet: Story = {
  render: () => (
    <div className="grid gap-4">
      <PublicProjectHero
        maker="Maya Chen"
        title="Civic signal map"
        claim="A reviewer-ready project page showing the claim, role, sources, outcome, and remaining proof gap."
        visibility="link-only"
        evidenceCount={7}
        strongestArtifact="Live map used in a neighborhood grant review packet."
        primaryInspectionHref="#timeline"
      />
      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <FeaturedProjectProof
          title="Civic signal map"
          claim="Maps eligibility and documentation gaps for local organizations."
          maker="Maya Chen"
          href="#project"
          evidenceCount={7}
          openGapCount={1}
          strongestArtifact="Live map used in a grant review packet."
        />
        <VouchBlock
          state="success"
          title="Role confirmed by professor review"
          description="The vouch confirms Maya led the mapping interface and field research structure."
          witness="Professor Lee, Community Research Lab"
          action={
            <Button size="sm" variant="secondary" rightIcon={<Send />}>
              Request another
            </Button>
          }
        />
      </div>
      <PublicProofTimeline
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
            title: "Professor review confirms role",
            description: "Human witness attached to the project.",
            state: "verified",
            freshness: "Fresh",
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
        ]}
      />
    </div>
  ),
};
