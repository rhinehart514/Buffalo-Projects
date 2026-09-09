import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MapNavigation } from "./MapNavigation";

const auth = vi.hoisted(() => ({
  user: null as null | { photoURL?: string },
  signOut: vi.fn(),
}));
const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (state: typeof auth) => unknown) => selector(auth),
}));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/components/public/FirstSpacePopover", () => ({
  FirstSpacePopover: () => null,
}));

async function openAccount() {
  const user = userEvent.setup();
  await user.click(
    screen.getByRole("button", { name: "Your account", exact: true }),
  );
  return user;
}

describe("MapNavigation account", () => {
  beforeEach(() => {
    auth.user = null;
    vi.clearAllMocks();
  });
  it("offers profile creation while signed out and restores focus on Escape", async () => {
    render(<MapNavigation />);
    const user = await openAccount();
    expect(
      screen.getByRole("link", { name: "Create a profile" }),
    ).toHaveAttribute("href", "/join?redirect=%2Fapp%2Fprofile");
    expect(
      screen.queryByRole("button", { name: "Sign out" }),
    ).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Your account", exact: true }),
      ).toHaveFocus(),
    );
  });
  it("links the signed-in profile and signs out", async () => {
    auth.user = {};
    auth.signOut.mockResolvedValue(undefined);
    render(<MapNavigation />);
    const user = await openAccount();
    expect(screen.getByRole("link", { name: "Your profile" })).toHaveAttribute(
      "href",
      "/app/profile",
    );
    expect(
      screen.getByRole("link", { name: "Home", exact: true }),
    ).toHaveAttribute("href", "/app");
    expect(screen.queryByText("Your organizations")).not.toBeInTheDocument();
    expect(screen.queryByText("Create a profile")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Sign out", exact: true }),
    );
    expect(auth.signOut).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Your account", exact: true }),
      ).toHaveAttribute("aria-expanded", "false"),
    );
  });
  it("keeps the menu available when sign-out fails", async () => {
    auth.user = {};
    auth.signOut.mockRejectedValue(new Error("offline"));
    render(<MapNavigation />);
    const user = await openAccount();
    await user.click(
      screen.getByRole("button", { name: "Sign out", exact: true }),
    );
    expect(toast.error).toHaveBeenCalledWith(
      "Could not sign out. Please try again.",
    );
    expect(
      screen.getByRole("button", { name: "Sign out", exact: true }),
    ).toBeEnabled();
  });
  it("falls back to the profile icon if the avatar cannot load", () => {
    auth.user = { photoURL: "https://example.com/avatar.png" };
    render(<MapNavigation />);
    const trigger = screen.getByRole("button", {
      name: "Your account",
      exact: true,
    });
    fireEvent.error(trigger.querySelector("img")!);
    expect(trigger.querySelector("img")).toBeNull();
    expect(trigger.querySelector("svg")).not.toBeNull();
  });
});
