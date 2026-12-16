import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ownerPage, projectPage } from "./fixtures";

import type { OwnerReads } from "../OwnerSwitch";

import { NextRouterFrame, recordingRouter } from "@/test/NextRouterFrame";

// oxlint-disable-next-line anti-slop/no-module-mocking -- server actions call Firestore and Firebase Auth, which jsdom cannot reach
vi.mock("../ownerActions", () => ({
  readOwnPage: vi.fn(),
  readOwnProject: vi.fn(),
  repositoryCandidates: vi.fn(async () => ({ ok: true, value: [] })),
  readYourProjects: vi.fn(async () => ({ ok: true, value: null })),
}));
// oxlint-disable-next-line anti-slop/no-module-mocking -- reading the ID token needs a live Firebase Auth session
vi.mock("../ownerClient", () => ({ ownerToken: vi.fn(async () => "token") }));

const { OwnerSwitch } = await import("../OwnerSwitch");

/** Auth that says who is signed in, and the /api/builder answer for them. */
function signedInAs(handle: string | null) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ builder: handle ? { handle } : null })),
  );
  return async (
    onUser: (user: { getIdToken(): Promise<string> } | null) => void,
  ) => {
    onUser(handle ? { getIdToken: async () => "token" } : null);
    return () => undefined;
  };
}

function reads(overrides: Partial<OwnerReads> = {}): OwnerReads {
  return {
    page: vi.fn(async () => ({ ok: true as const, value: ownerPage })),
    project: vi.fn(async () => ({
      ok: true as const,
      value: projectPage(true),
    })),
    token: vi.fn(async () => "token"),
    ...overrides,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("OwnerSwitch", () => {
  it("shows the owner their page loading, never the 404, while it checks", async () => {
    let answer: (value: { ok: true; value: typeof ownerPage }) => void = () =>
      undefined;
    const owner = reads({
      page: vi.fn(
        () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
      ),
    });
    const router = recordingRouter();
    render(
      <NextRouterFrame pathname="/b/ada" router={router}>
        <OwnerSwitch
          handle="ada"
          subscribeToAuth={signedInAs("ada")}
          reads={owner}
          pending={<p>Loading your page</p>}
        >
          <p>Not found</p>
        </OwnerSwitch>
      </NextRouterFrame>,
    );
    expect(screen.getByText("Loading your page")).toBeVisible();
    expect(screen.queryByText("Not found")).toBeNull();
    await vi.waitFor(() => expect(owner.page).toHaveBeenCalled());
    expect(screen.queryByText("Not found")).toBeNull();
    answer({ ok: true, value: ownerPage });
    // Their own page is Your projects: still loading, never the 404, on the way.
    await vi.waitFor(() => expect(router.visits).toEqual(["/projects"]));
    expect(screen.getByText("Loading your page")).toBeVisible();
  });

  it("follows the address from the owner's page to one of their projects", async () => {
    const owner = reads();
    const router = recordingRouter();
    const view = (pathname: string) => (
      <NextRouterFrame pathname={pathname} router={router}>
        <OwnerSwitch subscribeToAuth={signedInAs("ada")} reads={owner}>
          <p>Not found</p>
        </OwnerSwitch>
      </NextRouterFrame>
    );
    const { rerender } = render(view("/b/ada"));
    await vi.waitFor(() => expect(router.visits).toEqual(["/projects"]));
    rerender(view("/b/ada/p1"));
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: projectPage(true).project.name,
      }),
    ).toBeVisible();
    expect(owner.project).toHaveBeenCalledWith("token", "ada", "p1");
  });

  it("says the owner's page didn't load, with a retry, instead of a 404", async () => {
    const owner = reads({
      page: vi.fn(async () => ({
        ok: false as const,
        error: "Sign in again to change your page.",
      })),
    });
    render(
      <NextRouterFrame pathname="/b/ada">
        <OwnerSwitch
          subscribeToAuth={signedInAs("ada")}
          reads={owner}
          pending={<p>Loading your page</p>}
        >
          <p>Not found</p>
        </OwnerSwitch>
      </NextRouterFrame>,
    );
    expect(await screen.findByText("Your project didn’t load.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.queryByText("Not found")).toBeNull();
  });

  it("shows the 404 once it knows the signed-in reader isn't the owner", async () => {
    render(
      <NextRouterFrame pathname="/b/ada">
        <OwnerSwitch
          handle="ada"
          subscribeToAuth={signedInAs("bea")}
          reads={reads()}
          pending={<p>Loading your page</p>}
        >
          <p>Not found</p>
        </OwnerSwitch>
      </NextRouterFrame>,
    );
    expect(await screen.findByText("Not found")).toBeVisible();
    expect(screen.queryByText("Loading your page")).toBeNull();
  });

  it("keeps the visitor's page for anyone who isn't the owner, and asks the server nothing", async () => {
    const owner = reads();
    render(
      <NextRouterFrame pathname="/b/ada">
        <OwnerSwitch
          handle="ada"
          subscribeToAuth={signedInAs("bea")}
          reads={owner}
        >
          <p>Visitor page</p>
        </OwnerSwitch>
      </NextRouterFrame>,
    );
    expect(await screen.findByText("Visitor page")).toBeVisible();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(owner.page).not.toHaveBeenCalled();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("sends the owner from their own page to Your projects", async () => {
    const owner = reads();
    const router = recordingRouter();
    render(
      <NextRouterFrame pathname="/b/ada" router={router}>
        <OwnerSwitch
          handle="ada"
          subscribeToAuth={signedInAs("ada")}
          reads={owner}
        >
          <p>Visitor page</p>
        </OwnerSwitch>
      </NextRouterFrame>,
    );
    await vi.waitFor(() => expect(router.visits).toEqual(["/projects"]));
    expect(owner.page).toHaveBeenCalledWith("token", "ada");
    expect(screen.queryByText("Visitor page")).toBeNull();
  });

  it("stays the visitor's page when the server says it isn't theirs", async () => {
    const owner = reads({
      page: vi.fn(async () => ({ ok: true as const, value: null })),
    });
    render(
      <NextRouterFrame pathname="/b/ada">
        <OwnerSwitch
          handle="ada"
          subscribeToAuth={signedInAs("ada")}
          reads={owner}
        >
          <p>Visitor page</p>
        </OwnerSwitch>
      </NextRouterFrame>,
    );
    await vi.waitFor(() => expect(owner.page).toHaveBeenCalled());
    expect(screen.getByText("Visitor page")).toBeVisible();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("opens the owner's own project on a project page", async () => {
    const owner = reads();
    render(
      <NextRouterFrame pathname="/b/ada/truckmap">
        <OwnerSwitch
          handle="ada"
          projectId="truckmap"
          subscribeToAuth={signedInAs("ada")}
          reads={owner}
        >
          <p>Not found</p>
        </OwnerSwitch>
      </NextRouterFrame>,
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Project settings" }),
    );
    expect(
      await screen.findByRole("button", { name: "Delete this project" }),
    ).toBeVisible();
    expect(owner.project).toHaveBeenCalledWith("token", "ada", "truckmap");
  });

  it("opens someone else's project for a teammate on it, with none of the owner's controls (12/15)", async () => {
    const owner = reads({
      project: vi.fn(async () => ({
        ok: true as const,
        value: {
          ...projectPage(true),
          isOwner: false,
          role: "contributor" as const,
        },
      })),
    });
    render(
      <NextRouterFrame pathname="/b/ada/truckmap">
        <OwnerSwitch
          handle="ada"
          projectId="truckmap"
          subscribeToAuth={signedInAs("bea")}
          reads={owner}
          pending={<p>Loading your project</p>}
        >
          <p>Not found</p>
        </OwnerSwitch>
      </NextRouterFrame>,
    );
    expect(
      await screen.findByRole("heading", { name: "TruckMap" }),
    ).toBeVisible();
    expect(owner.project).toHaveBeenCalledWith("token", "ada", "truckmap");
    expect(screen.queryByText("Not found")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Project settings" }),
    ).toBeNull();
  });

  it("follows your own project's link from an old handle to its address now", async () => {
    const owner = reads();
    const router = recordingRouter();
    render(
      <NextRouterFrame pathname="/b/old-ada/p1" router={router}>
        <OwnerSwitch
          subscribeToAuth={signedInAs("ada")}
          reads={owner}
          pending={<p>Loading your project</p>}
        >
          <p>Not here</p>
        </OwnerSwitch>
      </NextRouterFrame>,
    );
    await vi.waitFor(() =>
      expect(router.visits).toEqual([projectPage(true).project.path]),
    );
    expect(owner.project).toHaveBeenCalledWith("token", "ada", "p1");
    expect(screen.queryByText("Not here")).toBeNull();
  });

  it("says a project isn't here when it isn't yours under your handle either", async () => {
    const owner = reads({
      project: vi.fn(async () => ({ ok: true as const, value: null })),
    });
    const router = recordingRouter();
    render(
      <NextRouterFrame pathname="/b/bea/p1" router={router}>
        <OwnerSwitch
          subscribeToAuth={signedInAs("ada")}
          reads={owner}
          pending={<p>Loading your project</p>}
        >
          <p>Not here</p>
        </OwnerSwitch>
      </NextRouterFrame>,
    );
    expect(await screen.findByText("Not here")).toBeVisible();
    expect(router.visits).toEqual([]);
  });
});
