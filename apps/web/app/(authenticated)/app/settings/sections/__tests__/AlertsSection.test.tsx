import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { AlertsSection } from "../AlertsSection";

import type { AlertsView } from "@/alerts/contracts";

const state = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/alerts/client", () => ({ alertsRequest: state.request }));

const view: AlertsView = {
  searches: [
    {
      id: "s1",
      query: "healthcare jobs",
      layers: ["job"],
      createdAt: "2026-09-25T00:00:00.000Z",
      interpretation: "Searching healthcare",
    },
  ],
  preferences: { frequency: "daily", savedEventAlerts: false },
};

beforeEach(() => {
  vi.clearAllMocks();
  state.request.mockResolvedValue(view);
});

it("lists saved searches and changes preferences and saves in settings", async () => {
  render(<AlertsSection />);
  expect(await screen.findByText("“healthcare jobs”")).toBeVisible();
  await userEvent.click(screen.getByRole("radio", { name: "Weekly" }));
  expect(state.request).toHaveBeenLastCalledWith({
    action: "preferences",
    frequency: "weekly",
    savedEventAlerts: false,
  });
  await userEvent.click(
    screen.getByRole("switch", {
      name: "Email me about changes to events I saved",
    }),
  );
  expect(state.request).toHaveBeenLastCalledWith({
    action: "preferences",
    frequency: "daily",
    savedEventAlerts: true,
  });
  await userEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(state.request).toHaveBeenLastCalledWith({
    action: "remove-search",
    id: "s1",
  });
});
