import { describe, expect, it, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import BusinessModelCanvas from "./BusinessModelCanvas";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { Workspace } from "@/types";

const makeWorkspace = (overrides: Partial<Workspace> = {}): Workspace => ({
  id: "test-workspace-id",
  code: "ws-test",
  projectName: "Test WS",
  description: "",
  projectDescription: "",
  createdAt: new Date().toISOString(),
  lastModified: new Date().toISOString(),
  isPublic: false,
  bmcData: {
    keyPartners: "",
    keyActivities: "",
    keyResources: "",
    valuePropositions: "",
    customerRelationships: "",
    channels: "",
    customerSegments: "",
    costStructure: "",
    revenueStreams: "",
  },
  interviews: [],
  journal: [],
  versions: [],
  pivots: [],
  chatMessages: [],
  documents: [],
  evidenceLinks: {},
  contextNotes: [],
  iframeEmbeds: [],
  viewCount: 0,
  likeCount: 0,
  commentCount: 0,
  ...overrides,
});

beforeEach(() => {
  useWorkspaceStore.setState({ currentWorkspace: makeWorkspace() });
});

describe("BusinessModelCanvas", () => {
  it("updates store when editing a canvas field", async () => {
    render(<BusinessModelCanvas />);
    const user = userEvent.setup();

    // Find the Value propositions textarea via heading context
    const sectionHeading = await screen.findByRole("heading", {
      name: /value propositions/i,
    });
    const textarea =
      sectionHeading.parentElement?.parentElement?.querySelector("textarea");
    expect(textarea).toBeTruthy();

    await user.clear(textarea as HTMLTextAreaElement);
    await user.type(textarea as HTMLTextAreaElement, "Clear value promise");

    const updated = useWorkspaceStore.getState().currentWorkspace!;
    expect(updated.bmcData.valuePropositions).toBe("Clear value promise");
  });
});
