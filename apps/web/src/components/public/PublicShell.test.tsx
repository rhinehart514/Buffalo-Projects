import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  isShellPlaceCurrent,
  keepsOwnChrome,
  shellPlaces,
} from "./publicNavigation";
import { PublicShell } from "./PublicShell";

import { ProjectsHome } from "@/profile/projects/ProjectsHome";
import type { User } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame } from "@/test/NextRouterFrame";

function renderShell(
  pathname: string,
  { user = null }: { user?: Partial<User> | null } = {},
) {
  useAuthStore.setState({
    // SAFETY: tests describe only the User fields the shell reads.
    user: user as User | null,
    initialized: true,
    initialize: vi.fn(async () => undefined),
  });
  return render(
    <NextRouterFrame pathname={pathname}>
      <PublicShell>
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
  it("always shows Projects, and no signed-in places beside the six", () => {
    expect(shellPlaces().map((p) => p.label)).toEqual([
      "Jobs",
      "Events",
      "Projects",
      "Organizations",
      "Funding",
      "Reports",
    ]);
  });

  it("holds each place's detail pages and nothing that only shares a prefix", () => {
    const [jobs, events, projects, organizations, funding, reports] =
      shellPlaces();
    expect(isShellPlaceCurrent(jobs!, "/jobs/full-time")).toBe(true);
    expect(isShellPlaceCurrent(jobs!, "/jobs-report")).toBe(false);
    expect(isShellPlaceCurrent(events!, "/events/abc")).toBe(true);
    expect(isShellPlaceCurrent(organizations!, "/organizations/x/claim")).toBe(
      true,
    );
    expect(isShellPlaceCurrent(projects!, "/b/someone")).toBe(true);
    expect(isShellPlaceCurrent(projects!, "/b/someone/project-1")).toBe(true);
    expect(isShellPlaceCurrent(funding!, "/funding")).toBe(true);
    expect(isShellPlaceCurrent(funding!, "/funding/sbir-1")).toBe(true);
    expect(isShellPlaceCurrent(funding!, "/fundingx")).toBe(false);
    expect(isShellPlaceCurrent(reports!, "/data/jobs")).toBe(true);
    expect(isShellPlaceCurrent(reports!, "/about")).toBe(false);
  });

  it("leaves art-directed pages their own chrome", () => {
    for (const path of [
      "/vision",
      "/vision/piece",
      "/tuesdays",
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
    expect(within(nav).getByRole("link", { name: "Projects" })).toBeVisible();
  });

  it("marks Projects on a builder's page, and shows each place's count", () => {
    useAuthStore.setState({
      user: null,
      initialized: true,
      initialize: vi.fn(async () => undefined),
    });
    render(
      <NextRouterFrame pathname="/b/someone">
        <PublicShell
          counts={{
            jobs: { count: 1284, window: "today" },
            events: { count: 46, window: "this week" },
          }}
        >
          <main id="main-content">Page</main>
        </PublicShell>
      </NextRouterFrame>,
    );
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Projects" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // Each number says its window, so the sidebar and /events never disagree.
    expect(within(nav).getByRole("link", { name: /Jobs/ })).toHaveTextContent(
      "Jobs1,284 today",
    );
    expect(
      within(nav).getByRole("link", { name: /Events/ }),
    ).toHaveAccessibleName(/^Events\s*46\s*this week$/u);
  });

  it("offers Saved to everyone, right after Projects", () => {
    renderShell("/jobs");
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    const names = within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent);
    expect(names.indexOf("Saved")).toBe(names.indexOf("Projects") + 1);
    expect(within(nav).getByRole("link", { name: "Saved" })).toHaveAttribute(
      "href",
      "/?saved=1",
    );
  });

  it("keeps a signed-in builder's own places in the avatar menu, not the list", () => {
    renderShell("/jobs", { user: { uid: "u1" } });
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).queryByRole("group", { name: "Yours" })).toBeNull();
    for (const name of ["Projects", "Team", "Sources", "Settings", "Asks"]) {
      expect(within(nav).queryByRole("link", { name })).toBeNull();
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

  it("gives Cmd+K to a page's own search field instead of the palette", async () => {
    useAuthStore.setState({
      user: null,
      initialized: true,
      initialize: vi.fn(async () => undefined),
    });
    render(
      <NextRouterFrame pathname="/projects">
        <PublicShell>
          <main id="main-content">
            <ProjectsHome
              floor={{ programs: [], programCount: 0, events: [], mcpUrl: "" }}
              start=""
              keep=""
              add=""
              check={vi.fn()}
            />
          </main>
        </PublicShell>
      </NextRouterFrame>,
    );
    await act(async () => {
      fireEvent.keyDown(document, { key: "k", metaKey: true });
    });
    expect(
      screen.getByRole("textbox", { name: /What are you building\?/u }),
    ).toHaveFocus();
    expect(
      screen.queryByRole("dialog", { name: "Search Buffalo" }),
    ).not.toBeInTheDocument();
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
