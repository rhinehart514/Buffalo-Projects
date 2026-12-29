import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { YouMenu, YouTrigger } from "./YouMenu";

import { Button } from "@/components/ui/Button";

import * as tokens from "@/services/http/getIdToken";
import type { User } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame } from "@/test/NextRouterFrame";

// The account each test describes: only the User fields the menu reads.
let signedIn: Partial<User> | null = null;
const auth = {
  signOut: vi.fn<() => Promise<void>>(),
  initialize: vi.fn<() => Promise<void>>(),
};
let restoreToken = () => {};
let restoreFetch = () => {};

function Account() {
  const [open, setOpen] = useState(false);
  return (
    <YouMenu
      open={open}
      onOpenChange={setOpen}
      trigger={<Button aria-label="Your account" />}
    >
      <YouTrigger />
    </YouMenu>
  );
}

function renderMenu() {
  // The real store, holding the account each test describes.
  useAuthStore.setState({
    // SAFETY: tests describe only the User fields the menu reads.
    user: signedIn as User | null,
    initialized: true,
    initialize: auth.initialize,
    signOut: auth.signOut,
  });
  return render(
    <NextRouterFrame pathname="/about">
      <Account />
    </NextRouterFrame>,
  );
}

async function openAccount() {
  const user = userEvent.setup();
  await user.click(
    screen.getByRole("button", { name: "Your account", exact: true }),
  );
  return user;
}

describe("the You menu", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-09-23T12:00:00-04:00"));
    signedIn = null;
    vi.clearAllMocks();
    const tokenSpy = vi
      .spyOn(tokens, "getIdToken")
      .mockResolvedValue("test-token");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () =>
        Response.json({ builder: { handle: "ada" } }),
      );
    restoreToken = () => tokenSpy.mockRestore();
    restoreFetch = () => fetchSpy.mockRestore();
  });
  afterEach(() => {
    restoreToken();
    restoreFetch();
    vi.useRealTimers();
  });

  it("is the email door while signed out, and restores focus on Escape", async () => {
    renderMenu();
    const user = await openAccount();
    expect(screen.getByText("Keep what you find")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Continue with email" }),
    ).toBeVisible();
    // Signed out, the door is the one thing this menu asks for.
    expect(
      screen.queryByRole("link", { name: /Join Tuesday nights/u }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Your projects" }),
    ).not.toBeInTheDocument();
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

  it("shows who you are, your places, and signs out", async () => {
    signedIn = { uid: "u1", displayName: "Ada Lovelace", email: "a@b.co" };
    auth.signOut.mockResolvedValue(undefined);
    renderMenu();
    const user = await openAccount();
    expect(screen.getByRole("link", { name: /Ada Lovelace/u })).toHaveAttribute(
      "href",
      "/app/settings#account",
    );
    expect(screen.getByText("a@b.co")).toBeVisible();
    const places = within(
      screen.getByRole("navigation", { name: "Your places" }),
    );
    // Projects, Agents and Saved lead the sidebar; the menu keeps Settings.
    expect(places.getAllByRole("link").map((link) => link.textContent)).toEqual(
      ["Projects", "Agents", "Saved", "Settings"],
    );
    expect(places.getByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/app/settings",
    );
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(auth.signOut).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Your account", exact: true }),
      ).toHaveAttribute("aria-expanded", "false"),
    );
  });

  it("keeps the menu available when sign-out fails", async () => {
    signedIn = { uid: "u1", email: "a@b.co" };
    auth.signOut.mockRejectedValue(new Error("offline"));
    const toastError = vi.spyOn(toast, "error");
    renderMenu();
    const user = await openAccount();
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(toastError).toHaveBeenCalledWith(
      "Unable to sign out. Check your connection and try again.",
    );
    expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
  });

  it("falls back to the profile icon if the avatar cannot load", () => {
    signedIn = { uid: "u1", photoURL: "https://example.com/avatar.png" };
    renderMenu();
    const trigger = screen.getByRole("button", {
      name: "Your account",
      exact: true,
    });
    fireEvent.error(trigger.querySelector("img")!);
    expect(trigger.querySelector("img")).toBeNull();
    expect(trigger.querySelector("svg")).not.toBeNull();
  });
});
