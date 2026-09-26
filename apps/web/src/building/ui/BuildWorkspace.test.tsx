import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { BuildWorkspaceView } from "./BuildWorkspace";
import { PublicationControls } from "./Fields";
import type { BuildWorkspaceController } from "./client";
import { buildWorkspaceSchema } from "../workspaceContracts";

const data = buildWorkspaceSchema.parse({
  builder: {
    uid: "fixture-owner",
    name: "Fixture builder",
    handle: "fixture",
    teamOperator: true,
  },
  projects: [
    {
      id: "fixture-project",
      builderId: "fixture-owner",
      title: "A useful prototype",
      privacy: "private",
      currentAsk: "Need a reviewer",
    },
  ],
  cycles: [],
  asks: [],
  exhibits: [],
  outputs: [],
  responses: { sent: [], received: [] },
  loadedAt: "2026-10-13T16:00:00.000Z",
  recordLimit: 100,
});
function controller(
  patch: Partial<BuildWorkspaceController> = {},
): BuildWorkspaceController {
  return {
    data,
    error: null,
    message: null,
    busy: false,
    loading: false,
    reload: () => Promise.resolve(),
    send: () => Promise.resolve(true),
    ...patch,
  };
}

describe("build operating interface", () => {
  it("shows the existing Project and an independent build start", () => {
    render(<BuildWorkspaceView controller={controller()} />);
    expect(
      screen.getByRole("combobox", { name: "Current Project" }),
    ).toHaveTextContent("A useful prototype (private)");
    expect(
      screen.getByRole("button", { name: "Start my 12 weeks" }),
    ).toBeEnabled();
    expect(
      screen.getByText(/does not publish your profile or reserve equipment/),
    ).toBeInTheDocument();
  });
  it("sends an explicit start command without a fabricated start date", async () => {
    const send = vi.fn().mockResolvedValue(true);
    render(<BuildWorkspaceView controller={controller({ send })} />);
    fireEvent.click(screen.getByRole("button", { name: "Start my 12 weeks" }));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    const body = JSON.parse(send.mock.calls[0]?.[1] ?? "{}");
    expect(body).toMatchObject({
      action: "start",
      expectedRevision: 0,
      mode: "own-project",
      project: { ownerId: "fixture-owner", projectId: "fixture-project" },
    });
    expect(body.startedOn).toBeUndefined();
  });
  it("does not publish an ask merely by opening its editor", () => {
    const send = vi.fn().mockResolvedValue(true);
    render(<BuildWorkspaceView controller={controller({ send })} />);
    fireEvent.click(screen.getByRole("button", { name: "Ask or offer" }));
    expect(screen.getByLabelText("Current ask")).toHaveValue("Need a reviewer");
    expect(
      screen.getByRole("button", { name: "Prepare private draft" }),
    ).toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
  });
  it("requires an exact-content checkbox before publication", () => {
    const publish = vi.fn().mockResolvedValue(true);
    render(
      <PublicationControls
        publication="draft"
        busy={false}
        url="/asks/fixture"
        publish={publish}
        withdraw={() => Promise.resolve(true)}
      />,
    );
    const button = screen.getByRole("button", {
      name: "Publish reviewed content",
    });
    expect(button).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(publish).toHaveBeenCalledTimes(1);
  });
  it("keeps team weekly-output controls out of participant navigation", () => {
    render(
      <BuildWorkspaceView
        controller={controller({
          data: { ...data, builder: { ...data.builder, teamOperator: false } },
        })}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Weekly output" }),
    ).not.toBeInTheDocument();
  });
  it("exposes reload after a failure rather than inventing successful work", () => {
    render(
      <BuildWorkspaceView
        controller={controller({ data: null, error: "Service unavailable" })}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Service unavailable");
    expect(
      screen.getByRole("button", { name: "Reload saved work" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("A useful prototype")).not.toBeInTheDocument();
  });
});
