import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { forgetCohortMembership } from "@/components/public/cohort/useCohortMembership";
import * as tokens from "@/lib/http/getIdToken";

import { MapNavigation } from "./MapNavigation";

const auth = vi.hoisted(() => {
  const user: null | {
    uid?: string;
    displayName?: string | null;
    email?: string | null;
    photoURL?: string | null;
  } = null;
  return { user, signOut: vi.fn(), initialized: true, initialize: vi.fn() };
});
const membership = vi.hoisted(() => ({ joined: false as boolean | null }));
const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: <T,>(selector: (state: typeof auth) => T): T => selector(auth),
}));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/components/public/FirstSpacePopover", () => ({
  FirstSpacePopover: () => null,
}));

const router = {
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  prefetch: vi.fn(),
};
let restoreToken = () => {};
let restoreFetch = () => {};

function renderNavigation() {
  return render(
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value="/">
        <MapNavigation />
      </PathnameContext.Provider>
    </AppRouterContext.Provider>,
  );
}

async function openAccount() {
  const user = userEvent.setup();
  await user.click(
    screen.getByRole("button", { name: "Your account", exact: true }),
  );
  return user;
}

describe("MapNavigation account", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-09-23T12:00:00-04:00"));
    auth.user = null;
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
    // The next night lives beside You, not inside the signed-out door.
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
    auth.user = { uid: "u1", displayName: "Ada Lovelace", email: "a@b.co" };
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
      screen.getByRole("link", { name: "Organizations" }),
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
    auth.user = { uid: "u1", email: "a@b.co" };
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
    auth.user = { uid: "u1", email: "a@b.co" };
    membership.joined = true;
    renderNavigation();
    await openAccount();
    const ticket = screen.getByRole("region", { name: /^Tonight/u });
    expect(ticket).toHaveTextContent("Doors open");
    const actions = ticket.querySelectorAll("a");
    expect(actions[0]).toHaveTextContent("Directions");
  });

  it("keeps the menu available when sign-out fails", async () => {
    auth.user = { uid: "u1", email: "a@b.co" };
    auth.signOut.mockRejectedValue(new Error("offline"));
    renderNavigation();
    const user = await openAccount();
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(toast.error).toHaveBeenCalledWith(
      "Could not sign out. Please try again.",
    );
    expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
  });

  it("falls back to the profile icon if the avatar cannot load", () => {
    auth.user = { uid: "u1", photoURL: "https://example.com/avatar.png" };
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

describe("MapNavigation next night", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    auth.user = null;
    membership.joined = false;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("names the next night and unfolds the next three", async () => {
    vi.setSystemTime(new Date("2026-09-23T12:00:00-04:00"));
    renderNavigation();
    const chip = screen.getByRole("button", {
      name: "Next night: Tuesday, October 13, 6–9 pm at 469 Franklin",
    });
    await userEvent.setup().click(chip);
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("Tuesday, October 13");
    expect(rows[0]).toHaveTextContent("Up next");
    expect(rows[2]).toHaveTextContent("Tuesday, October 27");
    expect(screen.getByRole("link", { name: "All nights" })).toHaveAttribute(
      "href",
      "/cohorts/october-13",
    );
  });

  it("says open now while doors are open", () => {
    vi.setSystemTime(new Date("2026-10-13T19:00:00-04:00"));
    renderNavigation();
    expect(
      screen.getByRole("button", { name: /^Open now: Tuesday, October 13/u }),
    ).toBeVisible();
  });
});
