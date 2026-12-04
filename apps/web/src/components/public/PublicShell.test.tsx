import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  isShellPlaceCurrent,
  keepsOwnChrome,
  shellPlaces,
  YOUR_PLACES,
} from "./publicNavigation";
import { PublicShell } from "./PublicShell";

import type { User } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame } from "@/test/NextRouterFrame";

function renderShell(
  pathname: string,
  {
    builders = false,
    user = null,
  }: { builders?: boolean; user?: Partial<User> | null } = {},
) {
  useAuthStore.setState({
    // SAFETY: tests describe only the User fields the shell reads.
    user: user as User | null,
    initialized: true,
    initialize: vi.fn(async () => undefined),
  });
  return render(
    <NextRouterFrame pathname={pathname}>
      <PublicShell builders={builders}>
        <main id="main-content">Page</main>
      </PublicShell>
    </NextRouterFrame>,
  );
}

function sidebar() {
  const aside = document.querySelector<HTMLElement>("[data-public-sidebar]");
  if (!aside) {
    throw new Error("No sidebar rendered");
  }
  return within(aside);
}

describe("shell places", () => {
  it("shows Builders only while builder pages are public, and the builder's own places apart", () => {
    expect(shellPlaces({ builders: false }).map((p) => p.label)).toEqual([
      "Jobs",
      "Events",
      "Organizations",
      "Reports",
    ]);
    expect(shellPlaces({ builders: true }).map((p) => p.label)).toEqual([
      "Jobs",
      "Events",
      "Organizations",
      "Builders",
      "Reports",
    ]);
    expect(YOUR_PLACES.map((p) => [p.label, p.href])).toEqual([
      ["Projects", "/app"],
      ["Team", "/app/team"],
      ["Sources", "/app/sources"],
      ["Settings", "/app/settings"],
    ]);
  });

  it("holds each place's detail pages and nothing that only shares a prefix", () => {
    const [jobs, events, organizations, reports] = shellPlaces({
      builders: false,
    });
    const builders = shellPlaces({ builders: true })[3];
    expect(isShellPlaceCurrent(jobs!, "/jobs/full-time")).toBe(true);
    expect(isShellPlaceCurrent(jobs!, "/jobs-report")).toBe(false);
    expect(isShellPlaceCurrent(events!, "/events/abc")).toBe(true);
    expect(isShellPlaceCurrent(organizations!, "/organizations/x/claim")).toBe(
      true,
    );
    expect(isShellPlaceCurrent(builders!, "/b/someone")).toBe(true);
    expect(isShellPlaceCurrent(builders!, "/asks/1")).toBe(true);
    expect(isShellPlaceCurrent(reports!, "/data/jobs")).toBe(true);
    expect(isShellPlaceCurrent(reports!, "/about")).toBe(false);
  });

  it("marks one of the builder's own places for each signed-in page", () => {
    const [projects, team, sources, settings] = YOUR_PLACES;
    const at = (pathname: string) =>
      YOUR_PLACES.filter((place) => isShellPlaceCurrent(place, pathname));
    expect(at("/app")).toEqual([projects]);
    expect(at("/app/project/ada/puck")).toEqual([projects]);
    expect(at("/app/team/join/abc")).toEqual([team]);
    expect(at("/app/sources")).toEqual([sources]);
    expect(at("/app/settings")).toEqual([settings]);
    expect(at("/application")).toEqual([]);
  });

  it("leaves art-directed pages their own chrome", () => {
    for (const path of [
      "/vision",
      "/vision/piece",
      "/cohorts/october-13",
      "/open-cohort",
      "/events/abc/stage",
    ]) {
      expect(keepsOwnChrome(path)).toBe(true);
    }
    for (const path of ["/events/abc", "/about", "/visionary", "/jobs"]) {
      expect(keepsOwnChrome(path)).toBe(false);
    }
  });
});

describe("PublicShell", () => {
  it("marks the current place by aria-current and nothing else", () => {
    renderShell("/jobs/full-time");
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Jobs" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      within(nav)
        .getAllByRole("link")
        .filter((link) => link.getAttribute("aria-current")),
    ).toHaveLength(1);
    expect(within(nav).queryByRole("link", { name: "Builders" })).toBeNull();
  });

  it("shows Builders when its gate is open, and each place's count", () => {
    useAuthStore.setState({
      user: null,
      initialized: true,
      initialize: vi.fn(async () => undefined),
    });
    render(
      <NextRouterFrame pathname="/b/someone">
        <PublicShell builders counts={{ jobs: 1284, events: 46 }}>
          <main id="main-content">Page</main>
        </PublicShell>
      </NextRouterFrame>,
    );
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Builders" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(nav).getByRole("link", { name: /Jobs/ })).toHaveTextContent(
      "Jobs1,284",
    );
  });

  it("shows the builder's own places once signed in", () => {
    renderShell("/asks/abc", { builders: true, user: { uid: "u1" } });
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Builders" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(nav).queryByRole("link", { name: "Asks" })).toBeNull();
    const yours = within(nav).getByRole("group", { name: "Yours" });
    expect(
      within(yours)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/app", "/app/team", "/app/sources", "/app/settings"]);
  });

  it("keeps the builder's own places out of the list until someone signs in", () => {
    renderShell("/jobs");
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).queryByRole("group", { name: "Yours" })).toBeNull();
    // Closed, the asks view would open on nothing, so neither is offered.
    expect(within(nav).queryByRole("link", { name: "Asks" })).toBeNull();
    expect(within(nav).queryByRole("link", { name: "Builders" })).toBeNull();
  });

  it("opens the palette from the trigger and from Cmd+K", async () => {
    const user = userEvent.setup();
    renderShell("/about");
    await user.click(sidebar().getByRole("button", { name: "Search Buffalo" }));
    expect(
      await screen.findByRole("dialog", { name: "Search Buffalo" }),
    ).toBeVisible();
    await user.keyboard("{Escape}");
    await act(async () => {
      fireEvent.keyDown(document, { key: "k", metaKey: true });
    });
    expect(
      await screen.findByRole("dialog", { name: "Search Buffalo" }),
    ).toBeVisible();
  });

  it("opens the same places in a sheet from the phone menu", async () => {
    const user = userEvent.setup();
    renderShell("/organizations");
    await user.click(screen.getByRole("button", { name: "Menu" }));
    const sheet = await screen.findByRole("dialog", { name: "Menu" });
    expect(
      within(sheet).getByRole("link", { name: "Organizations" }),
    ).toHaveAttribute("aria-current", "page");
    expect(within(sheet).getByRole("link", { name: "Reports" })).toBeVisible();
  });

  it("keeps the top bar on an art-directed page", () => {
    const { container } = renderShell("/vision");
    expect(container.querySelector("[data-public-shell-nav]")).not.toBeNull();
    expect(container.querySelector("[data-public-sidebar]")).toBeNull();
  });
});
