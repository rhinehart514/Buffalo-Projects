import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MapNavigation } from "./MapNavigation";

import { forgetCohortMembership } from "@/components/public/cohort/useCohortMembership";
import type { CohortRoom } from "@/incubator/cohortRoom";
import type { User } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame } from "@/test/NextRouterFrame";

type Visible = Pick<User, "uid" | "displayName" | "email" | "photoURL">;

let signOuts = 0;
let signOutFails = false;

function signIn(visible: Visible) {
  useAuthStore.setState({
    // SAFETY: the navs read only uid, displayName, email and photoURL.
    user: visible as User,
    signOut: async () => {
      signOuts += 1;
      if (signOutFails) {
        throw new Error("offline");
      }
    },
  });
}

function onTheList(room: CohortRoom) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(room)),
  );
}

function renderNav() {
  render(
    <NextRouterFrame pathname="/">
      <MapNavigation />
      <Toaster />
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

const member: Visible = {
  uid: "u1",
  displayName: null,
  email: "a@b.co",
  photoURL: null,
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-23T12:00:00-04:00"));
  useAuthStore.setState({ user: null });
  forgetCohortMembership();
  onTheList({ joined: false, members: 0 });
  signOuts = 0;
  signOutFails = false;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("MapNavigation account", () => {
  it("offers sign-in and the next night while signed out, and restores focus on Escape", async () => {
    renderNav();
    const user = await openAccount();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(
      screen.getByRole("link", { name: /Join the cohort/u }),
    ).toHaveAttribute("href", "/cohorts/interest");
    expect(
      screen.getByRole("region", {
        name: "Next night: Tuesday, October 13, 6–9 pm at 469 Franklin",
      }),
    ).toBeVisible();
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
    signIn({ ...member, displayName: "Ada Lovelace" });
    renderNav();
    const user = await openAccount();
    expect(screen.getByRole("link", { name: /Ada Lovelace/u })).toHaveAttribute(
      "href",
      "/app/profile",
    );
    expect(screen.getByText("a@b.co")).toBeVisible();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "/app",
    );
    expect(
      screen.getByRole("link", { name: /Organizations & spaces/u }),
    ).toHaveAttribute("href", "/organizations");
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOuts).toBe(1);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Your account", exact: true }),
      ).toHaveAttribute("aria-expanded", "false"),
    );
  });

  it("turns the ticket into your calendar and directions once you have joined", async () => {
    signIn(member);
    onTheList({ joined: true, members: 4 });
    renderNav();
    await openAccount();
    const ticket = await screen.findByRole("region", { name: /^Your Tuesday/u });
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
    signIn(member);
    onTheList({ joined: true, members: 4 });
    renderNav();
    await openAccount();
    const ticket = await screen.findByRole("region", { name: /^Tonight/u });
    await waitFor(() => expect(ticket).toHaveTextContent("Doors open"));
    const actions = ticket.querySelectorAll("a");
    expect(actions[0]).toHaveTextContent("Directions");
  });

  it("keeps the menu available when sign-out fails", async () => {
    signIn(member);
    signOutFails = true;
    renderNav();
    const user = await openAccount();
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(
      await screen.findByText("Could not sign out. Please try again."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
  });

  it("falls back to the profile icon if the avatar cannot load", () => {
    signIn({ ...member, photoURL: "https://example.com/avatar.png" });
    renderNav();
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
  it("names the next night and unfolds the next three", async () => {
    renderNav();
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
    renderNav();
    expect(
      screen.getByRole("button", { name: /^Open now: Tuesday, October 13/u }),
    ).toBeVisible();
  });
});
