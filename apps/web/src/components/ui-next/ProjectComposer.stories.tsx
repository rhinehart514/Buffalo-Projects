"use client";

import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";

import {
  DEFAULT_PROJECT_COMPOSER_MODES,
  ProjectComposer,
  type ProjectComposerMode,
} from "./ProjectComposer";

const meta: Meta<typeof ProjectComposer> = {
  title: "ui-next/ProjectComposer",
  component: ProjectComposer,
  parameters: {
    layout: "padded",
  },
};

export default meta;

type Story = StoryObj<typeof ProjectComposer>;

export const Default: Story = {
  render: () => {
    const [value, setValue] = useState("");
    const [mode, setMode] = useState<ProjectComposerMode>(
      DEFAULT_PROJECT_COMPOSER_MODES[0]!,
    );

    return (
      <ProjectComposer
        value={value}
        onValueChange={setValue}
        selectedModeId={mode.id}
        onModeChange={setMode}
        onSubmit={() => setValue("")}
        approval={{
          label: "Approval flow",
          description:
            "Captured work stays private until evidence and visibility checks pass.",
          state: value.length > 24 ? "ready" : "needs-review",
        }}
      />
    );
  },
};

export const LoadingAndDisabled: Story = {
  render: () => (
    <ProjectComposer
      value="Turning this repo and pilot result into a reviewer-ready proof packet."
      onValueChange={() => undefined}
      onSubmit={() => undefined}
      selectedModeId="repo"
      isSubmitting
      approval={{
        label: "Approval flow",
        description: "Buffalo is checking source provenance and privacy.",
        state: "needs-review",
      }}
    />
  ),
};
