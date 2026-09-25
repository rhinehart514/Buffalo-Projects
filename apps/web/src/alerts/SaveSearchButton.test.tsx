import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import type { AlertsView } from "./contracts";
import { SaveSearchButton } from "./SaveSearchButton";

const state = vi.hoisted(() => ({
  user: { uid: "owner" } as { uid: string } | null,
  push: vi.fn(),
  request: vi.fn(),
}));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (s: typeof state) => unknown) => selector(state),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: state.push }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams("q=maker"),
}));
vi.mock("./client", () => ({ alertsRequest: state.request }));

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
  state.user = { uid: "owner" };
  state.request.mockResolvedValue(view);
});

it("saves the search box's words for the jobs and events layers in view", async () => {
  render(
    <SaveSearchButton query=" maker events " layers={["event", "place"]} />,
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Get email alerts for this search" }),
  );
  expect(state.request).toHaveBeenCalledWith({
    action: "save-search",
    query: "maker events",
    layers: ["event"],
  });
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Saved. New matches arrive by email",
  );
});

it("sends signed-out visitors to sign in and back to the same search", async () => {
  state.user = null;
  render(<SaveSearchButton query="maker events" layers={["event"]} />);
  await userEvent.click(screen.getByRole("button"));
  expect(state.push).toHaveBeenCalledWith("/signin?redirect=%2F%3Fq%3Dmaker");
  expect(state.request).not.toHaveBeenCalled();
});
