import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ProjectAhead } from "./ProjectAhead";

import type { User } from "@/domain/authUser";
import type { AddedItem } from "@/projectRecord/added";
import { useAuthStore } from "@/stores/authStore";

const item = (over: Partial<AddedItem>): AddedItem => ({
  path: "/funding/soon",
  kind: "funding",
  title: "Soon Grant",
  organization: "Fixture Fund",
  date: null,
  detail: "$100,000",
  addedAt: "2026-12-10T00:00:00.000Z",
  state: "open",
  ...over,
});

const signedIn = useAuthStore.getState();

beforeEach(() => {
  useAuthStore.setState({
    // SAFETY: the card list reads only the uid.
    user: { uid: "u1" } as User,
    initialized: true,
  });
});
afterEach(() => {
  useAuthStore.setState(signedIn);
  vi.unstubAllGlobals();
});

function show(projectId: string, canAdd: boolean, added: AddedItem[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ added })),
  );
  render(
    <ProjectAhead
      projectId={projectId}
      name="Koda"
      canAdd={canAdd}
      yours={[]}
      people={{}}
      programs={[]}
      fitWord={() => ""}
    />,
  );
}

it("says what changed about an added thing, and lets its team take it off", async () => {
  show("p1", true, [
    item({ state: "moved" }),
    item({ path: "/jobs/dev", kind: "job", title: "Developer", state: "gone" }),
  ]);
  expect(await screen.findByText("New date")).toBeInTheDocument();
  expect(screen.getByText("No longer listed")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Take Developer off Koda" }),
  ).toBeInTheDocument();
});

it("gives a viewer the same cards and no way to change them", async () => {
  show("p2", false, [item({})]);
  expect(await screen.findByText("Soon Grant")).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
});

it("says how to add the first thing only to someone who can", async () => {
  show("p3", false, []);
  await waitFor(() =>
    expect(screen.getByText("Nothing added yet.")).toBeInTheDocument(),
  );
});
