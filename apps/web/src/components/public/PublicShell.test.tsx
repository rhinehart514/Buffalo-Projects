import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  isShellPlaceCurrent,
  keepsOwnChrome,
  shellPlaces,
} from "./publicNavigation";
import { PublicShell, SIDEBAR_STORAGE_KEY } from "./PublicShell";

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

beforeEach(() => window.localStorage.clear());

describe("shell places", () => {
  it("lists at most seven places, Builders behind its gate and Your projects signed in", () => {
    expect(
      shellPlaces({ builders: false, signedIn: false }).map((p) => p.label),
    ).toEqual(["Jobs", "Events", "Organizations", "Asks", "Reports"]);
    const all = shellPlaces({ builders: true, signedIn: true });
    expect(all.map((p) => p.label)).toEqual([
      "Jobs",
      "Events",
      "Organizations",
      "Asks",
      "Builders",
      "Reports",
      "Your projects",
    ]);
    expect(all.length).toBeLessThanOrEqual(7);
  });

  it("holds each place's detail pages and nothing that only shares a prefix", () => {
    const [jobs, events, organizations, asks, builders, reports] = shellPlaces({
      builders: true,
      signedIn: false,
    });
    expect(isShellPlaceCurrent(jobs!, "/jobs/full-time")).toBe(true);
    expect(isShellPlaceCurrent(jobs!, "/jobs-report")).toBe(false);
    expect(isShellPlaceCurrent(events!, "/events/abc")).toBe(true);
    expect(isShellPlaceCurrent(organizations!, "/organizations/x/claim")).toBe(
      true,
    );
    expect(isShellPlaceCurrent(asks!, "/asks/1")).toBe(true);
    expect(isShellPlaceCurrent(builders!, "/b/someone")).toBe(true);
    expect(isShellPlaceCurrent(reports!, "/data/jobs")).toBe(true);
    expect(isShellPlaceCurrent(reports!, "/about")).toBe(false);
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

  it("shows Builders when its gate is open and Your projects once signed in", () => {
    renderShell("/b/someone", { builders: true, user: { uid: "u1" } });
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Builders" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      within(nav).getByRole("link", { name: "Your projects" }),
    ).toHaveAttribute("href", "/app");
  });

  it("folds to the rail, remembers it, and unfolds", async () => {
    const user = userEvent.setup();
    const { container, unmount } = renderShell("/about");
    const shell = container.querySelector("[data-chrome]");
    await user.click(
      sidebar().getByRole("button", { name: "Collapse sidebar" }),
    );
    expect(shell).toHaveAttribute("data-rail");
    expect(window.localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe("rail");
    unmount();

    const again = renderShell("/about");
    expect(again.container.querySelector("[data-chrome]")).toHaveAttribute(
      "data-rail",
    );
    // Folded, every place keeps its name for assistive tech.
    expect(sidebar().getByRole("link", { name: "Jobs" })).toBeInTheDocument();
    await user.click(sidebar().getByRole("button", { name: "Expand sidebar" }));
    expect(again.container.querySelector("[data-chrome]")).not.toHaveAttribute(
      "data-rail",
    );
    expect(window.localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBeNull();
  });

  it("still folds when storage is blocked", async () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    const spies = [
      vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked),
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked),
      vi.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked),
    ];
    const user = userEvent.setup();
    const { container } = renderShell("/about");
    await user.click(
      sidebar().getByRole("button", { name: "Collapse sidebar" }),
    );
    expect(container.querySelector("[data-chrome]")).toHaveAttribute(
      "data-rail",
    );
    await user.click(sidebar().getByRole("button", { name: "Expand sidebar" }));
    expect(container.querySelector("[data-chrome]")).not.toHaveAttribute(
      "data-rail",
    );
    for (const spy of spies) {
      spy.mockRestore();
    }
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
    expect(within(sheet).getByRole("link", { name: "Saved" })).toBeVisible();
  });

  it("keeps the top bar on an art-directed page", () => {
    const { container } = renderShell("/vision");
    expect(container.querySelector("[data-public-shell-nav]")).not.toBeNull();
    expect(container.querySelector("[data-public-sidebar]")).toBeNull();
  });
});
