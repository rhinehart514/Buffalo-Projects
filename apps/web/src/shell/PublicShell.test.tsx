import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  isShellPlaceCurrent,
  keepsOwnChrome,
  shellPlaces,
  siteSearchFor,
} from "./publicNavigation";
import { PublicShell } from "./PublicShell";

import { ProjectsHome } from "@/profile/projects/ProjectsHome";
import type { ShellYours } from "@/profile/yourProjects";
import { useShellYoursStore } from "@/profile/yourProjectsStore";
import type { User } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame } from "@/test/NextRouterFrame";
import {
  readSeen,
  useWhatsNewStore,
  writeSeen,
} from "@/releases/whatsNew/store";

/** What the sidebar reads for someone with `count` projects. */
function yoursWith(count: number): ShellYours {
  return {
    name: "Avery",
    projects: Array.from({ length: count }, (_, i) => ({
      id: `p${i}`,
      name: `Project ${i}`,
      path: `/b/avery/p${i}`,
      stage: "building" as const,
      picture: null,
      week: [0, 0, 0, 0, 0, 0, 1],
      quiet: false,
    })),
    sourced: true,
    strip: Array.from({ length: 28 }, () => 0 as const),
    daysWorked: 1,
    pace: null,
  };
}

function renderShell(
  pathname: string,
  {
    user = null,
    projects = 2,
    seen = "9999-12-31",
  }: {
    user?: Partial<User> | null;
    projects?: number | null;
    /** The last ship day this browser remembers; null for one it never met. */
    seen?: string | null;
  } = {},
) {
  // The sidebar's read, as the server would answer it; no request goes out.
  useShellYoursStore.setState({
    yours: user && projects !== null ? yoursWith(projects) : null,
    refresh: async () => undefined,
  });
  // Every ship day already seen, so the What's new pop-up stays shut.
  window.localStorage.clear();
  useWhatsNewStore.setState({ open: false, seen: undefined });
  if (user?.uid && seen) {
    writeSeen(user.uid, seen, window.localStorage);
  }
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
  it("always offers to start a project, never a bare Projects, and no signed-in places beside the five", () => {
    expect(shellPlaces().map((p) => p.label)).toEqual([
      "Jobs",
      "Events",
      "Start a project",
      "Organizations",
      "Funding",
    ]);
  });

  it("holds each place's detail pages and nothing that only shares a prefix", () => {
    const [jobs, events, projects, organizations, funding] = shellPlaces();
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
  });

  it("puts every page, Tuesday nights included, in the sidebar frame", () => {
    for (const path of [
      "/tuesdays",
      "/events/abc",
      "/about",
      "/vision",
      "/jobs",
    ]) {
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
    expect(
      within(nav).getByRole("link", { name: "Start a project" }),
    ).toBeVisible();
  });

  it("marks Start a project on a builder's page signed out, and shows each place's count", () => {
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
    expect(
      within(nav).getByRole("link", { name: "Start a project" }),
    ).toHaveAttribute("aria-current", "page");
    // Each number says its window, so the sidebar and /events never disagree.
    expect(within(nav).getByRole("link", { name: /Jobs/ })).toHaveTextContent(
      "Jobs1,284 today",
    );
    expect(
      within(nav).getByRole("link", { name: /Events/ }),
    ).toHaveAccessibleName(/^Events\s*46\s*this week$/u);
  });

  it("offers Saved to everyone, right after Start a project, above Buffalo's places", () => {
    renderShell("/jobs");
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    const names = within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent);
    expect(names.indexOf("Saved")).toBe(names.indexOf("Start a project") + 1);
    expect(names.indexOf("Jobs")).toBeGreaterThan(names.indexOf("Saved"));
    expect(within(nav).getByRole("link", { name: "Saved" })).toHaveAttribute(
      "href",
      "/saved",
    );
  });

  it("leads a signed-in builder's sidebar with their own places, and leaves Settings to the avatar menu", () => {
    renderShell("/projects", { user: { uid: "u1" } });
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    const lists = within(nav).getAllByRole("list");
    // Each project's own row sits under Projects; the places are the rest.
    const yours = within(lists[0]!)
      .getAllByRole("link")
      .filter((link) => !link.getAttribute("href")?.startsWith("/b/"));
    expect(yours.map((link) => link.textContent)).toEqual([
      "Projects2 projects",
      "Agents",
      "Saved",
    ]);
    expect(yours[0]).toHaveAttribute("href", "/projects");
    expect(yours[0]).toHaveAttribute("aria-current", "page");
    expect(yours[1]).toHaveAttribute("href", "/agents");
    expect(yours[2]).toHaveAttribute("href", "/saved");
    // Projects is listed once, as yours; Buffalo's places follow it.
    expect(
      within(nav).queryByRole("link", { name: "Start a project" }),
    ).toBeNull();
    // Who you are moves from the foot into the Yours card at the top.
    expect(sidebar().getByRole("region", { name: "Yours" })).toBeVisible();
    expect(
      within(lists.at(-1)!).getByRole("link", { name: "Jobs" }),
    ).toBeVisible();
    for (const name of ["Team", "Settings", "Asks"]) {
      expect(within(nav).queryByRole("link", { name })).toBeNull();
    }
  });

  it("gives someone with no project Start a project and Saved, and nothing about building", () => {
    renderShell("/saved", { user: { uid: "u1" }, projects: 0 });
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    const yours = within(within(nav).getAllByRole("list")[0]!).getAllByRole(
      "link",
    );
    expect(yours.map((link) => link.textContent)).toEqual([
      "Start a project",
      "Saved",
    ]);
    expect(yours[0]).toHaveAttribute("href", "/projects");
    expect(yours[1]).toHaveAttribute("aria-current", "page");
    for (const name of [/^Agents/u, /^Projects/u]) {
      expect(within(nav).queryByRole("link", { name })).toBeNull();
    }
    // No days to count yet: the card is just who you are.
    expect(
      within(sidebar().getByRole("region", { name: "Yours" })).queryByText(
        /count your days|days worked/u,
      ),
    ).toBeNull();
  });

  it("holds the room, never the signed-out places, while your projects load", () => {
    renderShell("/saved", { user: { uid: "u1" }, projects: null });
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    expect(
      within(nav).queryByRole("link", { name: "Start a project" }),
    ).toBeNull();
    expect(within(nav).queryByRole("link", { name: "Saved" })).toBeNull();
    expect(within(nav).getByRole("link", { name: "Jobs" })).toBeVisible();
  });

  it("shows a place's count only when there is something to count", () => {
    useAuthStore.setState({
      user: null,
      initialized: true,
      initialize: vi.fn(async () => undefined),
    });
    render(
      <NextRouterFrame pathname="/about">
        <PublicShell
          counts={{
            jobs: { count: 0, window: "today" },
            events: { count: 4, window: "this week" },
          }}
        >
          <main id="main-content">Page</main>
        </PublicShell>
      </NextRouterFrame>,
    );
    expect(sidebar().getByRole("link", { name: "Jobs" })).toHaveTextContent(
      /^Jobs$/u,
    );
    expect(sidebar().getByRole("link", { name: /^Events/u })).toHaveTextContent(
      /4/u,
    );
  });

  it("marks Agents as where you are on /agents", () => {
    renderShell("/agents", { user: { uid: "u1" } });
    const nav = sidebar().getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Agents" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      within(nav).getByRole("link", { name: /^Projects/u }),
    ).not.toHaveAttribute("aria-current");
  });

  it("gives every page one search field, and / focuses it", async () => {
    renderShell("/about");
    // The sidebar holds it; a phone reaches ⌘K from the top bar's glass, and
    // the foot holds the tab bar instead (12/17).
    const bars = screen.getAllByRole("search", { name: "Search Buffalo jobs" });
    expect(bars).toHaveLength(1);
    const bar = bars[0]!;
    expect(bar.closest("[data-site-search]")).toHaveAttribute(
      "data-site-search",
      "side",
    );
    expect(bar).toHaveAttribute("action", "/jobs");
    expect(bar).toHaveAttribute("method", "get");
    const field = within(bar).getByRole("searchbox");
    expect(field).toHaveAttribute("name", "q");
    expect(field).toBeRequired();
    expect(screen.queryByRole("button", { name: /Jump to/u })).toBeNull();
    await act(async () => {
      fireEvent.keyDown(document.body, { key: "/" });
    });
    expect(field).toHaveFocus();
  });

  it("opens the command menu with Cmd+K and goes where it is told", async () => {
    renderShell("/about");
    await act(async () => {
      fireEvent.keyDown(document, { key: "k", metaKey: true });
    });
    const menu = await screen.findByRole("dialog", { name: "Go to" });
    const field = within(menu).getByRole("combobox", {
      name: /Go to a place or a project, or search/u,
    });
    await waitFor(() => expect(field).toHaveFocus());
    expect(within(menu).getByRole("option", { name: /Jobs/u })).toBeVisible();
    expect(within(menu).getByRole("option", { name: /Map/u })).toBeVisible();
    fireEvent.change(field, { target: { value: "nurse" } });
    expect(
      within(menu).getByRole("option", {
        name: /Search events for “nurse”/u,
      }),
    ).toBeVisible();
  });

  it("leaves a typed slash alone in another field", async () => {
    renderShell("/about");
    const other = document.createElement("input");
    document.body.append(other);
    other.focus();
    await act(async () => {
      fireEvent.keyDown(other, { key: "/" });
    });
    expect(other).toHaveFocus();
    other.remove();
  });

  it("counts the jobs it searches in the placeholder", () => {
    useAuthStore.setState({
      user: null,
      initialized: true,
      initialize: vi.fn(async () => undefined),
    });
    render(
      <NextRouterFrame pathname="/jobs">
        <PublicShell counts={{ jobs: { count: 3723, window: "today" } }}>
          <main id="main-content">Page</main>
        </PublicShell>
      </NextRouterFrame>,
    );
    for (const field of screen.getAllByRole("searchbox")) {
      expect(field).toHaveAttribute("placeholder", "Search 3,723 jobs");
      // On the list it searches, an empty search clears the filter.
      expect(field).not.toBeRequired();
    }
  });

  it("gives / to a page's own field and keeps Cmd+K for the one search", async () => {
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
    // The field lives behind the bar's one button, Start a project.
    fireEvent.click(screen.getByRole("button", { name: "Start a project" }));
    const field = screen.getByRole("textbox", {
      name: /What you’re building in a sentence/u,
    });
    field.blur();
    await act(async () => {
      fireEvent.keyDown(document, { key: "/" });
    });
    expect(field).toHaveFocus();
    field.blur();
    await act(async () => {
      fireEvent.keyDown(document, { key: "k", metaKey: true });
    });
    expect(screen.getByRole("dialog", { name: "Go to" })).toBeInTheDocument();
    // The canvas's own field is the one search: the foot bar steps aside.
    expect(
      screen.queryByRole("search", { name: "Search Buffalo jobs" }),
    ).toBeNull();
  });

  it("gives a phone a tab bar: yours, then Buffalo's four places, the current one marked", () => {
    renderShell("/events/holidays");
    const tabs = screen.getByRole("navigation", { name: "Places" });
    const links = within(tabs).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Start",
      "Jobs",
      "Events",
      "Organizations",
      "Funding",
    ]);
    expect(within(tabs).getByRole("link", { name: "Events" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Search Buffalo" })).toBeTruthy();
  });

  it("calls the phone's first tab Projects once you have one", () => {
    renderShell("/projects", { user: { uid: "u1" } });
    const tabs = screen.getByRole("navigation", { name: "Places" });
    expect(within(tabs).getAllByRole("link")).toHaveLength(5);
    expect(
      within(tabs).getByRole("link", { name: "Projects" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("closes the phone menu as Feedback opens from it", async () => {
    const user = userEvent.setup();
    renderShell("/jobs", { user: { uid: "u1" } });
    await user.click(screen.getByRole("button", { name: "Menu" }));
    const sheet = await screen.findByRole("dialog", { name: "Menu" });
    await user.click(within(sheet).getByRole("button", { name: /Feedback/u }));
    expect(useWhatsNewStore.getState()).toMatchObject({
      open: true,
      tab: "feedback",
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull(),
    );
  });

  it("never opens What's new by itself for a visitor or an account it has not met", async () => {
    renderShell("/projects");
    await act(async () => undefined);
    expect(useWhatsNewStore.getState().open).toBe(false);
    renderShell("/projects", { user: { uid: "new" }, seen: null });
    await waitFor(() =>
      expect(readSeen("new", window.localStorage)).not.toBeNull(),
    );
    expect(useWhatsNewStore.getState().open).toBe(false);
  });

  it("keeps the map's search at a phone's foot, and no other page's", () => {
    renderShell("/map");
    expect(document.querySelector('[data-site-search="dock"]')).not.toBeNull();
  });

  it("asks a visitor to sign in from the sidebar's foot", () => {
    renderShell("/jobs");
    const card = sidebar().getByRole("region", { name: "Sign in" });
    expect(
      within(card).getByText(
        "Sign in to start a project and add what it needs.",
      ),
    ).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Sign in" })).toBeTruthy();
  });

  it("opens the same places in a sheet from the phone menu", async () => {
    const user = userEvent.setup();
    renderShell("/organizations");
    await user.click(screen.getByRole("button", { name: "Menu" }));
    const sheet = await screen.findByRole("dialog", { name: "Menu" });
    expect(
      within(sheet).getByRole("link", { name: "Organizations" }),
    ).toHaveAttribute("aria-current", "page");
    expect(within(sheet).queryByRole("link", { name: "Reports" })).toBeNull();
  });

  it("draws Tuesday nights in the sidebar frame", () => {
    const { container } = renderShell("/tuesdays");
    expect(container.querySelector("[data-public-shell-nav]")).toBeNull();
    expect(container.querySelector("[data-public-sidebar]")).not.toBeNull();
  });
});

describe("the search bar's target", () => {
  const counts = {
    jobs: { count: 3723, window: "today" },
    events: { count: 427, window: "this week" },
  };
  it.each([
    ["/jobs", "/jobs", {}, "Search 3,723 jobs"],
    ["/jobs/role/nurse", "/jobs", {}, "Search 3,723 jobs"],
    ["/events", "/events", {}, "Search events"],
    ["/events/abc", "/events", {}, "Search events"],
    ["/organizations/x", "/organizations", {}, "Search organizations"],
    ["/funding/sbir-1", "/funding", {}, "Search funding"],
    ["/map", "/map", {}, "Search the map"],
    ["/", "/jobs", {}, "Search 3,723 jobs"],
    ["/about", "/jobs", {}, "Search 3,723 jobs"],
    ["/reports", "/jobs", {}, "Search 3,723 jobs"],
  ])("on %s searches %s", (path, action, hidden, placeholder) => {
    expect(siteSearchFor(path, counts)).toMatchObject({
      action,
      hidden,
      placeholder,
    });
  });

  it("says what it searches without a number when it has none", () => {
    expect(siteSearchFor("/jobs")?.placeholder).toBe("Search jobs");
  });

  it.each([
    "/admin",
    "/app/settings",
    "/signin",
    "/projects",
    "/b/ada/x",
    "/saved",
    "/agents",
    // These lists filter as you type in a field of their own.
    "/organizations",
    "/funding",
  ])("shows no bar on %s", (path) => {
    expect(siteSearchFor(path, counts)).toBeNull();
  });
});
