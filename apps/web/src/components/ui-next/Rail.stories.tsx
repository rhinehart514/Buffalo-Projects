import type { Story } from "@ladle/react";
import { Eye, FileWarning, Send, ShieldCheck } from "lucide-react";

import { Badge, Button, Rail, RailItem, RailSection } from ".";

export const ReadinessRail: Story = () => (
  <Rail
    className="max-w-sm"
    title="Readiness"
    description="Persistent context for proof quality, privacy, and send decisions."
    actions={
      <Badge variant="warning" appearance="light">
        2 gaps
      </Badge>
    }
  >
    <RailSection title="Evidence">
      <RailItem
        active
        icon={<ShieldCheck aria-hidden />}
        label="Repository"
        value="Verified"
        description="README, commits, and live URL are attached."
        status="success"
        statusLabel="Ready"
      />
      <RailItem
        icon={<FileWarning aria-hidden />}
        label="Outcome source"
        value="Missing"
        description="Attach a note or reviewer-visible source before sending."
        status="warning"
        statusLabel="Missing source"
      />
    </RailSection>
    <RailSection title="Privacy">
      <RailItem
        icon={<Eye aria-hidden />}
        label="Mentor vouch"
        value="Private"
        description="Stored in the workspace until the builder approves visibility."
        status="secondary"
        statusLabel="Private"
      />
    </RailSection>
    <RailSection title="Next action">
      <Button size="sm" className="w-full" rightIcon={<Send aria-hidden />}>
        Draft send
      </Button>
    </RailSection>
  </Rail>
);

export const RailVariants: Story = () => (
  <div className="grid max-w-5xl gap-4 md:grid-cols-3">
    <Rail title="Default" description="Quiet context rail.">
      <RailSection>
        <RailItem
          label="Ready evidence"
          value="3"
          status="success"
          statusLabel="Ready"
        />
      </RailSection>
    </Rail>
    <Rail
      variant="solid"
      title="Solid"
      description="Stable workspace side panel."
    >
      <RailSection>
        <RailItem
          label="Trust gaps"
          value="2"
          status="warning"
          statusLabel="Review"
        />
      </RailSection>
    </Rail>
    <Rail
      variant="accent"
      title="Accent"
      description="Use sparingly for send path."
    >
      <RailSection>
        <RailItem
          label="Send kit"
          value="Ready"
          status="info"
          statusLabel="Selected"
        />
      </RailSection>
    </Rail>
  </div>
);
