import type { Story } from "@ladle/react";
import { ArrowRight, FileCheck2, MessageSquareText } from "lucide-react";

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
} from ".";

export const Variants: Story = () => (
  <div className="grid max-w-5xl gap-4 md:grid-cols-2">
    <Card variant="default">
      <CardMeta>Default</CardMeta>
      <CardTitle className="mt-2">Quiet repeated object</CardTitle>
      <CardDescription>
        Use for ordinary project cards, rows, and compact workspace groupings.
      </CardDescription>
    </Card>
    <Card variant="raised">
      <CardMeta>Raised</CardMeta>
      <CardTitle className="mt-2">Primary object in focus</CardTitle>
      <CardDescription>
        Use when the card is the thing the user should inspect next.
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
      <CardTitle className="mt-2">Trust gap</CardTitle>
      <CardDescription>
        Use for missing evidence, privacy blockers, or send-readiness issues.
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
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-panel border border-glass-border bg-background p-3">
          <p className="text-lg font-semibold tabular-nums text-foreground">
            26
          </p>
          <p className="text-xs text-foreground-secondary">commits</p>
        </div>
        <div className="rounded-panel border border-glass-border bg-background p-3">
          <p className="text-lg font-semibold tabular-nums text-foreground">
            4
          </p>
          <p className="text-xs text-foreground-secondary">contributors</p>
        </div>
        <div className="rounded-panel border border-glass-border bg-background p-3">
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
