import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { AlertsSection } from "../AlertsSection";

import type { AlertsView } from "@/alerts/contracts";
import { useAuthStore } from "@/stores/authStore";
import { mockUser } from "@/test/setup/firebase-mocks";

const request = vi.fn();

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
  request.mockResolvedValue(view);
  useAuthStore.setState({ user: mockUser });
});

it("lists saved searches and changes preferences and saves in settings", async () => {
  render(<AlertsSection request={request} />);
  expect(await screen.findByText("“healthcare jobs”")).toBeVisible();
  await userEvent.click(screen.getByRole("radio", { name: "Weekly" }));
  expect(request).toHaveBeenLastCalledWith({
    action: "preferences",
    frequency: "weekly",
    savedEventAlerts: false,
  });
  await userEvent.click(
    screen.getByRole("switch", {
      name: "Email me about changes to events I saved",
    }),
  );
  expect(request).toHaveBeenLastCalledWith({
    action: "preferences",
    frequency: "daily",
    savedEventAlerts: true,
  });
  await userEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(request).toHaveBeenLastCalledWith({
    action: "remove-search",
    id: "s1",
  });
});

it("asks unverified people to verify before digests can reach them", async () => {
  const sendVerification = vi.fn(async () => undefined);
  useAuthStore.setState({
    user: { ...mockUser, email: "new@example.com", emailVerified: false },
  });
  render(
    <AlertsSection request={request} sendVerification={sendVerification} />,
  );
  expect(
    await screen.findByText(
      "Alert emails only go to a verified address. Verify new@example.com to receive them.",
    ),
  ).toBeVisible();
  await userEvent.click(
    screen.getByRole("button", { name: "Send verification email" }),
  );
  expect(sendVerification).toHaveBeenCalledTimes(1);
});

it("shows no verification notice for a verified address", async () => {
  render(<AlertsSection request={request} />);
  await screen.findByText("“healthcare jobs”");
  expect(
    screen.queryByRole("button", { name: "Send verification email" }),
  ).not.toBeInTheDocument();
});
