"use client";

import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

import { Button } from "./Button";
import {
  EvidenceReviewDrawer,
  OperatorQueueTable,
  SupportActionRow,
  type OperatorQueueItem,
} from "./OperatorSurfaces";

const meta: Meta = {
  title: "ui-next/Operator Surfaces",
  parameters: {
    layout: "padded",
  },
};

export default meta;

type Story = StoryObj;

const items: OperatorQueueItem[] = [
  {
    id: "maya",
    builder: "Maya Chen",
    project: "Civic signal map",
    trustGap: "Outcome source",
    readiness: "needs-review",
    risk: "medium",
    lastActivity: "2h ago",
    score: 84,
  },
  {
    id: "jon",
    builder: "Jon Bell",
    project: "Campus pantry intake",
    trustGap: "Role clarity",
    readiness: "blocked",
    risk: "high",
    lastActivity: "1d ago",
    score: 71,
  },
];

export const QueueAndDrawer: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState<OperatorQueueItem | null>(items[0]!);

    return (
      <div className="space-y-4">
        <OperatorQueueTable
          items={items}
          activeId={active?.id}
          onInspect={(item) => {
            setActive(item);
            setOpen(true);
          }}
        />
        <div className="grid gap-3 md:grid-cols-2">
          <SupportActionRow
            title="Approve source repair"
            description="Marks the attached source as usable for reviewer proof."
            auditContext="operator id, project id, source id, timestamp"
            risk="medium"
            icon={<CheckCircle2 aria-hidden />}
          />
          <SupportActionRow
            title="Hide unsafe evidence"
            description="Keeps a private artifact out of the public proof page."
            auditContext="operator id, visibility change, reason"
            risk="high"
            icon={<AlertTriangle aria-hidden />}
          />
        </div>
        <EvidenceReviewDrawer
          open={open}
          onOpenChange={setOpen}
          title={active?.project ?? "Evidence review"}
          source="github.com/maya/civic-signal-map"
          provenance="Repository, deployment, and README detected."
          visibility="link-only"
          contribution={active?.trustGap ?? "Source contribution"}
          risk="Outcome claim still needs attached organizer source."
          actions={
            <>
              <Button size="sm">Approve repair</Button>
              <Button size="sm" variant="secondary">
                Flag risk
              </Button>
            </>
          }
        />
      </div>
    );
  },
};
