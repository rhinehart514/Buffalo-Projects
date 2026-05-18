import type { Story } from "@ladle/react";
import {
  ArrowRight,
  FileCheck2,
  FileWarning,
  MessageSquareText,
  Send,
} from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
  CoreObjectFrame,
} from ".";

export const BoundedObjects: Story = () => (
  <div className="grid max-w-5xl gap-4 md:grid-cols-2">
    <Card variant="default">
      <CardMeta>Project object</CardMeta>
      <CardTitle className="mt-2">Campus pantry intake redesign</CardTitle>
      <CardDescription>
        Use cards only when the boundary means one project, note, warning, send
        target, or evidence object.
      </CardDescription>
    </Card>
    <Card variant="raised">
      <CardMeta>Send target</CardMeta>
      <CardTitle className="mt-2">Professor review packet</CardTitle>
      <CardDescription>
        Raised cards focus one bounded action object. Broad page sections should
        use `Surface`, not `Card`.
      </CardDescription>
    </Card>
    <Card variant="evidence">
      <CardMeta>Evidence</CardMeta>
      <CardTitle className="mt-2">Source with provenance</CardTitle>
      <CardDescription>
        Use for proof objects: repo, live URL, screenshot, vouch, or outcome.
      </CardDescription>
    </Card>
    <Card variant="warning">
      <CardMeta>Warning</CardMeta>
      <CardTitle className="mt-2">Outcome source is missing</CardTitle>
      <CardDescription>
        Warning cards name one exact risk and the repair path. They are not
        generic alert containers.
      </CardDescription>
    </Card>
  </div>
);

export const EvidenceCard: Story = () => (
  <Card variant="evidence" radius="xl" className="max-w-xl">
    <CardHeader>
      <div>
        <CardMeta>Repository evidence</CardMeta>
        <CardTitle className="mt-2">github.com/maya/civic-signal-map</CardTitle>
      </div>
      <Badge variant="success" appearance="light">
        Verified
      </Badge>
    </CardHeader>
    <CardContent>
      <CardDescription>
        26 commits, README, and live deployment detected. This source supports
        the build claim and gives reviewers something inspectable.
      </CardDescription>
      <div className="grid divide-y divide-glass-border border-y border-glass-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="py-3 sm:px-3 sm:first:pl-0">
          <p className="text-lg font-semibold tabular-nums text-foreground">
            26
          </p>
          <p className="text-xs text-foreground-secondary">commits</p>
        </div>
        <div className="py-3 sm:px-3">
          <p className="text-lg font-semibold tabular-nums text-foreground">
            4
          </p>
          <p className="text-xs text-foreground-secondary">contributors</p>
        </div>
        <div className="py-3 sm:px-3 sm:last:pr-0">
          <p className="text-lg font-semibold tabular-nums text-foreground">
            1
          </p>
          <p className="text-xs text-foreground-secondary">open gap</p>
        </div>
      </div>
    </CardContent>
    <CardFooter>
      <Button size="sm" rightIcon={<ArrowRight aria-hidden />}>
        Inspect source
      </Button>
      <Button size="sm" variant="secondary">
        Attach note
      </Button>
    </CardFooter>
  </Card>
);

export const CoachNote: Story = () => (
  <Card variant="note" className="max-w-lg">
    <CardHeader>
      <CardTitle className="flex items-center gap-2">
        <MessageSquareText aria-hidden className="size-4" />
        Coach note
      </CardTitle>
    </CardHeader>
    <CardDescription>
      The strongest proof is the organizer test. Attach that note before sending
      this to a reviewer.
    </CardDescription>
    <CardFooter>
      <Button
        size="sm"
        variant="secondary"
        leftIcon={<FileCheck2 aria-hidden />}
      >
        Add source
      </Button>
    </CardFooter>
  </Card>
);

export const ProjectObjectCard: Story = () => (
  <Card variant="raised" radius="xl" className="max-w-3xl">
    <CoreObjectFrame
      eyebrow="Project"
      title="Civic signal map for neighborhood grants"
      description="Maps grant eligibility, documentation gaps, and reviewer-ready claims."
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
    />
  </Card>
);

export const TrustGapCard: Story = () => (
  <Card variant="warning" className="max-w-lg">
    <CardHeader>
      <CardTitle className="flex items-center gap-2">
        <FileWarning aria-hidden className="size-4" />
        Outcome source is missing
      </CardTitle>
    </CardHeader>
    <CardDescription>
      The public proof page says 11 neighborhood groups used the map, but the
      source is not attached yet. Add the organizer note before sending.
    </CardDescription>
    <CardFooter>
      <Button
        size="sm"
        variant="secondary"
        leftIcon={<FileCheck2 aria-hidden />}
      >
        Add source
      </Button>
    </CardFooter>
  </Card>
);
