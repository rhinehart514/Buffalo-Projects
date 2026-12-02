import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { SubscribeToOwnerAuth } from "@/profile/owner";
import { EditProjectLink } from "@/profile/public/project/components/EditProjectLink";
import { ProjectPage } from "@/profile/public/project/ProjectPage";

import type { Builder } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";

afterEach(() => vi.unstubAllGlobals());

/** A reader signed in as `handle`, or signed out with null. */
function readerIs(handle: string | null): SubscribeToOwnerAuth {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ builder: handle ? { handle } : null })),
  );
  return async (onUser) => {
    onUser(handle ? { getIdToken: async () => `token-${handle}` } : null);
    return () => undefined;
  };
}

const builder = {
  uid: "builder-1",
  name: "Jordan Builder",
  handle: "jordan",
  email: "jordan@example.com",
  track: "builder",
  role: "builder",
  mode: "solo",
  tags: [],
  privacy: "public",
} satisfies Builder;

const project = {
  id: "project-1",
  builderId: "builder-1",
  slug: "campus-food",
  title: "Campus Food Prototype",
  description: "A student ordering workflow.",
  privacy: "public",
  order: 0,
  createdAt: new Date("2026-04-20T12:00:00Z"),
  lastActiveAt: new Date("2026-05-01T12:00:00Z"),
  asks: [
    {
      id: "now",
      kind: "need" as const,
      reach: null,
      title: "Beta testers",
      text: "Five people for the demo.",
      expiresOn: "2026-12-20",
      status: "open" as const,
      resolution: null,
      updatedAt: "2026-11-01T12:00:00.000Z",
      revision: 1,
      url: "https://buffaloprojects.com/asks/now",
      responseUrl: "https://buffaloprojects.com/asks/now#respond",
    },
  ],
} satisfies Project & { asks: unknown[] };

function draw() {
  render(
    <ProjectPage
      builder={builder}
      project={project}
      vouches={[]}
      workEntries={[]}
      handle="jordan"
      builderHref="/b/jordan"
      gitHubActivity={null}
    />,
  );
}

/** None of the editor's parts are ever drawn on the public page. */
function expectNoEditor() {
  expect(screen.queryByRole("region", { name: "Coming in" })).toBeNull();
  expect(screen.queryByRole("region", { name: "Who took part" })).toBeNull();
  expect(screen.queryByRole("button", { name: /new ask/i })).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByText(/your projects/i)).toBeNull();
}

describe("a project's public page edits nothing", () => {
  it("draws its asks and none of the editor's parts", () => {
    draw();
    expect(screen.getByRole("heading", { name: /^Asks/ })).toBeInTheDocument();
    expectNoEditor();
  });
});

describe("the way from a project's page to its editor", () => {
  function link(subscribe: SubscribeToOwnerAuth) {
    render(
      <EditProjectLink
        handle="jordan"
        projectId="project-1"
        subscribeToAuth={subscribe}
      />,
    );
  }

  it("is there for the page's owner, once, to the one editor", async () => {
    link(readerIs("jordan"));
    expect(await screen.findByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      "/app/project-1",
    );
    expect(screen.getAllByRole("link", { name: "Edit" })).toHaveLength(1);
  });

  it("is not there for another signed-in builder", async () => {
    const subscribe = readerIs("someone-else");
    link(subscribe);
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
  });

  it("is not there for a signed-out reader", () => {
    link(readerIs(null));
    expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
