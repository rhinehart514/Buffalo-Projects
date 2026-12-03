import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { forgetCohortMembership } from "./cohort/useCohortMembership";
import { PublicShellNav } from "./PublicShellNav";

import * as tokens from "@/lib/http/getIdToken";
import type { User } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame } from "@/test/NextRouterFrame";

// The account each test describes: only the User fields the menu reads.
let signedIn: Partial<User> | null = null;
const auth = {
  signOut: vi.fn<() => Promise<void>>(),
  initialize: vi.fn<() => Promise<void>>(),
};
const membership = { joined: false as boolean | null };
let restoreToken = () => {};
let restoreFetch = () => {};

function renderNavigation(
  pathname = "/about",
  props: Partial<Parameters<typeof PublicShellNav>[0]> = {},
) {
  // The real store, holding the account each test describes.
  useAuthStore.setState({
    // SAFETY: tests describe only the User fields the menu reads.
    user: signedIn as User | null,
    initialized: true,
    initialize: auth.initialize,
    signOut: auth.signOut,
  });
  return render(
    <NextRouterFrame pathname={pathname}>
      <PublicShellNav builders={false} {...props} />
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

describe("PublicShellNav account", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-09-23T12:00:00-04:00"));
    signedIn = null;
    membership.joined = false;
    vi.clearAllMocks();
    forgetCohortMembership();
    const tokenSpy = vi
      .spyOn(tokens, "getIdToken")
      .mockResolvedValue("test-token");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () =>
        Response.json({ joined: membership.joined, members: 1 }),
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
    renderNavigation();
    const user = await openAccount();
    expect(screen.getByText("Keep what you find")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Continue with email" }),
    ).toBeVisible();
    // Signed out, the door is the one thing this menu asks for.
    expect(
      screen.queryByRole("link", { name: /Join the cohort/u }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Home" }),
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
    renderNavigation();
    const user = await openAccount();
    expect(screen.getByRole("link", { name: /Ada Lovelace/u })).toHaveAttribute(
      "href",
      "/app/settings#account",
    );
    expect(screen.getByText("a@b.co")).toBeVisible();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "/app",
    );
    expect(
      within(screen.getByRole("navigation", { name: "Your places" })).getByRole(
        "link",
        {
          name: "Organizations",
        },
      ),
    ).toHaveAttribute("href", "/organizations");
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(auth.signOut).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Your account", exact: true }),
      ).toHaveAttribute("aria-expanded", "false"),
    );
  });

  it("turns the ticket into your calendar and directions once you have joined", async () => {
    signedIn = { uid: "u1", email: "a@b.co" };
    membership.joined = true;
    renderNavigation();
    await openAccount();
    const ticket = screen.getByRole("region", { name: /^Your Tuesday/u });
    expect(ticket).toHaveTextContent("You’re on");
    expect(
      screen.getByRole("link", { name: "Add to calendar" }),
    ).toHaveAttribute("href", "/cohorts/october-13/calendar.ics");
    expect(screen.getByRole("link", { name: "Directions" })).toHaveAttribute(
      "href",
      expect.stringContaining("google.com/maps"),
    );
    expect(
      screen.queryByRole("link", { name: /Join the cohort/u }),
    ).not.toBeInTheDocument();
  });

  it("leads with directions on the night itself", async () => {
    vi.setSystemTime(new Date("2026-10-13T18:30:00-04:00"));
    signedIn = { uid: "u1", email: "a@b.co" };
    membership.joined = true;
    renderNavigation();
    await openAccount();
    const ticket = screen.getByRole("region", { name: /^Tonight/u });
    expect(ticket).toHaveTextContent("Doors open");
    const actions = ticket.querySelectorAll("a");
    expect(actions[0]).toHaveTextContent("Directions");
  });

  it("keeps the menu available when sign-out fails", async () => {
    signedIn = { uid: "u1", email: "a@b.co" };
    auth.signOut.mockRejectedValue(new Error("offline"));
    const toastError = vi.spyOn(toast, "error");
    renderNavigation();
    const user = await openAccount();
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(toastError).toHaveBeenCalledWith(
      "Could not sign out. Please try again.",
    );
    expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
  });

  it("falls back to the profile icon if the avatar cannot load", () => {
    signedIn = { uid: "u1", photoURL: "https://example.com/avatar.png" };
    renderNavigation();
    const trigger = screen.getByRole("button", {
      name: "Your account",
      exact: true,
    });
    fireEvent.error(trigger.querySelector("img")!);
    expect(trigger.querySelector("img")).toBeNull();
    expect(trigger.querySelector("svg")).not.toBeNull();
  });
});

describe("PublicShellNav bar", () => {
  beforeEach(() => {
    signedIn = null;
  });

  it("keeps brand, the sidebar's places, search, Saved and You in one order", () => {
    renderNavigation("/jobs/role/nurse");
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    const names = [...nav.querySelectorAll("a, input, button")].map(
      (element) =>
        element.getAttribute("aria-label") ?? element.textContent?.trim(),
    );
    expect(names).toEqual([
      "Buffalo Projects home",
      "Jobs",
      "Events",
      "Organizations",
      "Reports",
      "Search Buffalo jobs, events and organizations",
      "Saved",
      "Your account",
    ]);
    expect(screen.getByRole("link", { name: "Jobs" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("offers Builders only once builder pages are public", () => {
    renderNavigation("/builders", { builders: true });
    expect(screen.getByRole("link", { name: "Builders" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("searches into the Map and opens Saved on the Map", () => {
    renderNavigation();
    const search = screen.getByRole("search");
    expect(search).toHaveAttribute("action", "/");
    expect(search).toHaveAttribute("method", "get");
    expect(
      screen.getByRole("searchbox", {
        name: "Search Buffalo jobs, events and organizations",
      }),
    ).toHaveAttribute("name", "q");
    expect(screen.getByRole("link", { name: "Saved" })).toHaveAttribute(
      "href",
      "/?saved=1",
    );
  });

  it("focuses search with Command K", () => {
    renderNavigation();
    fireEvent.keyDown(document, { key: "k", metaKey: true });
    expect(screen.getByRole("searchbox")).toHaveFocus();
  });

  it("takes the Map's own search and Saved in the same slots", () => {
    renderNavigation("/", {
      search: <form role="search" aria-label="Map search" />,
      saved: <button type="button">Map saved</button>,
    });
    expect(screen.getByRole("search", { name: "Map search" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Map saved" })).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Saved" }),
    ).not.toBeInTheDocument();
  });

  it("leaves search out on sign-in pages but keeps the rest of the bar", () => {
    renderNavigation("/signin", { search: false });
    expect(screen.queryByRole("search")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Jobs" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Your account" })).toBeVisible();
  });

  it("carries no cohort date or space promotion", () => {
    renderNavigation();
    expect(
      screen.queryByRole("button", { name: /night|Tuesday|first space/iu }),
    ).not.toBeInTheDocument();
  });
});
