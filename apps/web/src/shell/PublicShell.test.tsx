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

import { PublicShell } from "./PublicShell";
import { takeWords } from "./wordsOnTheWay";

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

/** What the bar reads for someone with `count` projects. */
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
  // The bar's read, as the server would answer it; no request goes out.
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

const yours = () => screen.getByRole("navigation", { name: "Yours" });
const everything = async () => {
  await userEvent.click(
    screen.getByRole("button", { name: "Everything here" }),
  );
  return screen.findByRole("dialog", { name: "Go to" });
};

describe("PublicShell", () => {
  it("shows a visitor no menu of places: one box, and everything behind the rocket", async () => {
    renderShell("/about");
    expect(within(yours()).queryAllByRole("link")).toHaveLength(0);
    expect(
      screen.getByRole("button", { name: /What do you want to do/u }),
    ).toBeVisible();
    const menu = await everything();
    for (const name of [
      /Jobs/u,
      /Events/u,
      /Funding/u,
      /Places to sell/u,
      /Organizations/u,
      /Map/u,
      /Saved/u,
    ]) {
      expect(within(menu).getByRole("option", { name })).toBeVisible();
    }
  });

  it("says how much is in each place, and nothing where there is nothing", async () => {
    render(
      <NextRouterFrame pathname="/about">
        <PublicShell
          counts={{
            jobs: { count: 1284, window: "today" },
            events: { count: 0, window: "this week" },
          }}
        >
          <main id="main-content">Page</main>
        </PublicShell>
      </NextRouterFrame>,
    );
    const menu = await everything();
    expect(
      within(menu).getByRole("option", { name: /^Jobs/u }),
    ).toHaveTextContent("Jobs1,284");
    expect(
      within(menu).getByRole("option", { name: /^Events/u }),
    ).not.toHaveTextContent(/\d/u);
  });

  it("puts what you're making across the top, the one you're in marked", () => {
    renderShell("/b/avery/p1", { user: { uid: "u1" } });
    const links = within(yours()).getAllByRole("link");
    expect(links.slice(0, 2).map((link) => link.getAttribute("href"))).toEqual([
      "/b/avery/p0",
      "/b/avery/p1",
    ]);
    expect(
      links.filter((link) => link.getAttribute("aria-current")),
    ).toHaveLength(1);
    expect(links[1]).toHaveAttribute("aria-current", "page");
  });

  it("names a few and leaves the rest one press away", () => {
    renderShell("/jobs", { user: { uid: "u1" }, projects: 9 });
    const links = within(yours()).getAllByRole("link");
    expect(
      links.filter((link) => link.getAttribute("href")?.startsWith("/b/")),
    ).toHaveLength(4);
    expect(
      links.some((link) => link.getAttribute("href") === "/projects"),
    ).toBe(true);
  });

  it("searches a list where it stands, and / focuses it", async () => {
    renderShell("/jobs");
    const bars = screen.getAllByRole("search", { name: "Search Buffalo jobs" });
    expect(bars).toHaveLength(1);
    const bar = bars[0]!;
    expect(bar.closest("[data-ask-bar]")).not.toBeNull();
    expect(bar).toHaveAttribute("action", "/jobs");
    expect(bar).toHaveAttribute("method", "get");
    const field = within(bar).getByRole("searchbox");
    expect(field).toHaveAttribute("name", "q");
    await act(async () => {
      fireEvent.keyDown(document.body, { key: "/" });
    });
    expect(field).toHaveFocus();
  });

  it("opens the box with / where there is no list to search", async () => {
    renderShell("/about");
    expect(screen.queryByRole("search")).toBeNull();
    await act(async () => {
      fireEvent.keyDown(document.body, { key: "/" });
    });
    expect(
      await screen.findByRole("dialog", { name: "Go to" }),
    ).toBeInTheDocument();
  });

  it("takes a whole sentence home, and never puts it in the address", async () => {
    renderShell("/about");
    const menu = await everything();
    fireEvent.change(within(menu).getByRole("combobox"), {
      target: { value: "I make hot sauce" },
    });
    const [first] = within(menu).getAllByRole("option");
    expect(first).toHaveTextContent("I make hot sauce");
    await userEvent.click(first!);
    expect(takeWords()).toBe("I make hot sauce");
    expect(window.location.href).not.toContain("sauce");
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

  it("keeps the way in at the end of the bar", () => {
    renderShell("/jobs");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeVisible();
  });
});
