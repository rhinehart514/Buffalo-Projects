import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { nextStepsRequest } from "./client";
import { NextSteps } from "./NextSteps";

vi.mock("./client", () => ({ nextStepsRequest: vi.fn() }));
vi.mock("./useNextSteps", () => ({
  useNextSteps: () => ({
    loading: false,
    error: "",
    refresh: vi.fn(),
    data: {
      intention: { text: "", projectId: null },
      items: [
        {
          id: "event:one",
          kind: "event",
          title: "Workshop open evening",
          organization: "Local workshop",
          location: "Buffalo",
          summary: "Visit the workshop.",
          facts: [],
          savedAt: "2026-09-08",
          href: "/events?item=event:one",
          projectId: null,
          note: "",
        },
      ],
    },
  }),
}));
beforeEach(() => vi.clearAllMocks());
it("retains failed private follow-up, connects it to a project, and never publishes an update implicitly", async () => {
  const user = userEvent.setup();
  render(
    <NextSteps
      projects={[
        { id: "project-one", title: "Neighborhood workshop" },
        { id: "encrypted", title: "Private vault", privacy: "encrypted" },
      ]}
    />,
  );
  await user.click(
    screen.getByRole("button", { name: /Workshop open evening/ }),
  );
  expect(
    screen.queryByRole("option", { name: "Private vault" }),
  ).not.toBeInTheDocument();
  await user.selectOptions(
    screen.getByLabelText("Connect to a project"),
    "project-one",
  );
  await user.type(
    screen.getByLabelText("Your follow-up"),
    "Ask about vacant space.",
  );
  vi.mocked(nextStepsRequest).mockRejectedValueOnce(
    new Error("Connection lost"),
  );
  await user.click(screen.getByRole("button", { name: "Save follow-up" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Connection lost");
  expect(screen.getByLabelText("Your follow-up")).toHaveValue(
    "Ask about vacant space.",
  );
  vi.mocked(nextStepsRequest).mockResolvedValueOnce({
    intention: { text: "", projectId: null },
    items: [],
  });
  await user.click(screen.getByRole("button", { name: "Save follow-up" }));
  expect(await screen.findByText("Saved to your account")).toBeVisible();
  expect(nextStepsRequest).toHaveBeenLastCalledWith({
    action: "context",
    id: "event:one",
    projectId: "project-one",
    note: "Ask about vacant space.",
  });
  expect(
    screen.getByText(/Nothing is added to your public profile/),
  ).toBeVisible();
});
