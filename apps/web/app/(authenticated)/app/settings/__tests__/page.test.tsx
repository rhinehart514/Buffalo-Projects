import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import SettingsPage from "../page";

const state = vi.hoisted(() => ({
  user: { uid: "owner", email: "owner@test.local" },
  loading: false,
  replace: vi.fn(),
}));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (s: typeof state) => unknown) => selector(state),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: state.replace }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/http/getIdToken", () => ({ getIdToken: async () => "token" }));
beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/app/settings");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        builder: { uid: "owner", handle: "owner", email: "owner@test.local" },
      }),
    ),
  );
});
it("keeps credentials in settings and removes the duplicate profile editor", async () => {
  render(<SettingsPage />);
  expect(await screen.findByText("owner@test.local")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Profile", exact: true }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Vouch policy")).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("button", { name: "Delete account", exact: true }),
  );
  expect(window.location.hash).toBe("#danger");
});
it.each(["profile", "privacy"])(
  "redirects old #%s links to the new introduction",
  async (hash) => {
    window.history.replaceState(null, "", `/app/settings#${hash}`);
    render(<SettingsPage />);
    expect(state.replace).toHaveBeenCalledWith("/app/profile");
    await screen.findByText("owner@test.local");
  },
);
it("keeps a failed load retryable instead of presenting account setup", async () => {
  const fetchMock = vi.mocked(fetch);
  fetchMock.mockResolvedValueOnce(Response.json({}, { status: 500 }));
  render(<SettingsPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Settings couldn’t load",
  );
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("owner@test.local")).toBeVisible();
});
