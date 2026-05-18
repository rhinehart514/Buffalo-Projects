import type { Meta, StoryObj } from "@storybook/react";
import { Send } from "lucide-react";

import { Button } from "./Button";
import { ReadinessGate, SendKit, TrustGapCard } from "./TrustPrimitives";

const meta: Meta = {
  title: "ui-next/Trust Primitives",
  parameters: {
    layout: "centered",
  },
};

export default meta;

type Story = StoryObj;

export const ProofWorkspaceSet: Story = {
  render: () => (
    <div className="grid w-[980px] max-w-full gap-4 lg:grid-cols-[1fr_0.9fr]">
      <ReadinessGate
        status="not-ready"
        title="Not ready for a grant reviewer yet"
        description="Use this gate when the next action depends on proof quality, privacy, and source repair instead of generic scores."
        checks={[
          {
            label: "Repository evidence",
            status: "ready",
            description: "README, commits, and live URL are attached.",
          },
          {
            label: "Outcome source",
            status: "missing",
            description: "Attach the organizer note before sending.",
          },
          {
            label: "Mentor vouch",
            status: "private",
            description: "Stored in workspace until approved.",
          },
        ]}
        nextAction={<Button size="sm">Add outcome source</Button>}
        secondaryAction={
          <Button size="sm" variant="secondary">
            Keep private
          </Button>
        }
      />

      <div className="grid gap-4">
        <TrustGapCard
          title="Outcome claim needs a source"
          gap="The project says 11 neighborhood groups used the map, but no source is attached."
          whyItMatters="A reviewer can inspect the repository, but cannot verify the real-world outcome."
          reviewerImpact="The page may look polished while leaving the highest-value claim unsupported."
          repairAction={<Button size="sm">Attach source</Button>}
          dismissAction={
            <Button size="sm" variant="ghost">
              Defer
            </Button>
          }
        />
        <SendKit
          audience="mentor review"
          strongestLink="buffaloprojects.com/b/maya/civic-map"
          snippet="I built a civic signal map and attached the repo, live map, and field notes. The outcome source is the one open repair."
          privacyWarning="Mentor vouch is private until Maya approves it."
          vouchAsk="Can you confirm Maya's role in the field research?"
          signalToWatch="Did the reviewer inspect the live map after opening?"
          primaryAction={
            <Button size="sm" rightIcon={<Send aria-hidden />}>
              Draft send
            </Button>
          }
        />
      </div>
    </div>
  ),
};
