import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { SaveButton } from "./SaveButton";

import { forgetOwnerReads } from "@/stores/ownerReads";
import { useAuthStore } from "@/stores/authStore";
import { mockAuth, mockUser } from "@/test/setup/firebase-mocks";

const KEY = "buffalo-projects:public-map:saved:v1";

/** The account's saved list as the server answers it. */
function saved(...ids: string[]) {
  return Response.json({
    items: ids.map((id) => ({
      id,
      kind: "job",
      title: id,
      organization: "Acme",
      summary: "",
      location: "",
      facts: [],
      href: "/jobs",
      savedAt: "2026-12-21T12:00:00.000Z",
    })),
  });
}

const fetcher = vi.fn<typeof fetch>();
const writes = () =>
  fetcher.mock.calls.filter(([, init]) => init?.method === "PUT");

beforeEach(() => {
  window.localStorage.clear();
  forgetOwnerReads();
  fetcher.mockReset();
  vi.stubGlobal("fetch", fetcher);
});
afterEach(() => {
  mockAuth.currentUser = mockUser;
  vi.unstubAllGlobals();
});

function as(user: typeof mockUser | null) {
  mockAuth.currentUser = user;
  act(() => useAuthStore.setState({ user, initialized: true, loading: false }));
}

it("signed out, keeps an opening on this device by its key", async () => {
  as(null);
  render(<SaveButton opening="place:elmwood-market" title="Elmwood Market" />);
  await userEvent.click(
    screen.getByRole("button", { name: "Save Elmwood Market" }),
  );
  expect(JSON.parse(window.localStorage.getItem(KEY) ?? "null")).toMatchObject({
    ids: ["place:elmwood-market"],
  });
});

it("signed out, keeps it on this device and takes it off again", async () => {
  as(null);
  render(<SaveButton path="/jobs/acme-cook-1x" title="Line cook" />);
  await userEvent.click(screen.getByRole("button", { name: "Save Line cook" }));
  expect(JSON.parse(window.localStorage.getItem(KEY) ?? "null")).toEqual({
    version: 1,
    ids: ["job:acme-cook-1x"],
    names: { "job:acme-cook-1x": "Line cook" },
  });
  const on = screen.getByRole("button", { name: "Saved: Line cook" });
  expect(on).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(on);
  expect(window.localStorage.getItem(KEY)).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});

it("reads the account once for every button on the page, and saves to it", async () => {
  fetcher.mockResolvedValueOnce(saved("event:night"));
  as(mockUser);
  render(
    <>
      <SaveButton path="/events/night" title="Hiring night" />
      <SaveButton path="/jobs/acme-cook-1x" title="Line cook" />
      <SaveButton path="/funding/luminate" title="Luminate" />
    </>,
  );
  await screen.findByRole("button", { name: "Saved: Hiring night" });
  expect(
    screen.getByRole("button", { name: "Save Line cook" }),
  ).toHaveAttribute("aria-pressed", "false");
  expect(fetcher).toHaveBeenCalledOnce();

  fetcher
    .mockResolvedValueOnce(Response.json({ ok: true }))
    .mockResolvedValue(saved("event:night", "funding:luminate"));
  await userEvent.click(screen.getByRole("button", { name: "Save Luminate" }));
  expect(
    await screen.findByRole("button", { name: "Saved: Luminate" }),
  ).toBeVisible();
  await waitFor(() => expect(writes()).toHaveLength(1));
  expect(JSON.parse(String(writes()[0]?.[1]?.body))).toMatchObject({
    action: "save",
    id: "funding:luminate",
  });
  expect(window.localStorage.getItem(KEY)).toBeNull();
});
