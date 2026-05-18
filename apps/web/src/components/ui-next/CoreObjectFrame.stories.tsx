import type { Story } from "@ladle/react";
import { ExternalLink, GitBranch, Send } from "lucide-react";

import { Button, Card, CoreObjectFrame, Surface } from ".";

export const ProjectIdentity: Story = () => (
  <Card variant="evidence" radius="xl" className="max-w-3xl">
    <CoreObjectFrame
      eyebrow="Project"
      icon={<GitBranch aria-hidden />}
      title="Civic signal map for neighborhood grants"
      description="Maps eligibility, documentation gaps, and reviewer-ready claims."
      owner="Maya Chen"
      source="GitHub + field notes"
      timestamp="2h ago"
      visibility="Link-only"
      evidenceCount={3}
      trustState="success"
      trustLabel="Verified"
      readinessState="warning"
      readinessLabel="Missing source"
      strongestArtifact="Live map used in a neighborhood grant review packet."
      primaryAction={
        <Button size="sm" rightIcon={<Send aria-hidden />}>
          Draft send
        </Button>
      }
      secondaryAction={
        <Button
          size="sm"
          variant="secondary"
          rightIcon={<ExternalLink aria-hidden />}
        >
          Inspect
        </Button>
      }
    />
  </Card>
);

export const CompactReviewObject: Story = () => (
  <Surface variant="solid" radius="xl" padding="lg" className="max-w-xl">
    <CoreObjectFrame
      density="compact"
      eyebrow="Evidence"
      title="Organizer note confirms outcome claim"
      description="Private note can support the reviewer-facing outcome after approval."
      source="Manual note"
      timestamp="Today"
      visibility="Private"
      trustState="warning"
      trustLabel="Needs approval"
      reviewState="info"
      reviewLabel="In review"
    />
  </Surface>
);
