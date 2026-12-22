import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";

import { SaveButton } from "./SaveButton";

import { forgetOwnerReads } from "@/profile/ownerReads";
import { useAuthStore } from "@/stores/authStore";
import { mockAuth, mockUser } from "@/test/setup/firebase-mocks";

const KEY = "buffalo-projects:public-map:saved:v1";
class Held {
  ids: string[] = [];
  calls: string[] = [];
}
const held = new Held();

beforeEach(() => {
  window.localStorage.clear();
  forgetOwnerReads();
  held.ids = [];
  held.calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "PUT") {
        const { action, id } = z
          .object({ action: z.string(), id: z.string() })
          .parse(JSON.parse(String(init.body)));
        held.calls.push(`${action} ${id}`);
        held.ids =
          action === "save"
            ? [...held.ids, id]
            : held.ids.filter((each) => each !== id);
        return Response.json({ ok: true });
      }
      held.calls.push("read");
      return Response.json({
        intention: { text: "", projectId: null },
        items: held.ids.map((id) => ({
          id,
          kind: "job",
          title: id,
          organization: "Acme",
          summary: "",
          location: "",
          facts: [],
          href: "/jobs",
          savedAt: "2026-12-21T12:00:00.000Z",
          projectId: null,
          note: "",
        })),
      });
    }),
  );
});
afterEach(() => {
  mockAuth.currentUser = mockUser;
  vi.unstubAllGlobals();
});

function as(user: typeof mockUser | null) {
  mockAuth.currentUser = user;
  act(() => useAuthStore.setState({ user, initialized: true, loading: false }));
}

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
  expect(held.calls).toEqual([]);
});

it("reads the account once for every button on the page, and saves to it", async () => {
  held.ids = ["event:night"];
  as(mockUser);
  render(
    <>
      <SaveButton path="/events/night" title="Hiring night" />
      <SaveButton path="/jobs/acme-cook-1x" title="Line cook" />
      <SaveButton path="/funding/luminate" title="Luminate" />
    </>,
  );
  await screen.findByRole("button", { name: "Saved: Hiring night" });
  expect(held.calls).toEqual(["read"]);
  await userEvent.click(screen.getByRole("button", { name: "Save Luminate" }));
  expect(
    await screen.findByRole("button", { name: "Saved: Luminate" }),
  ).toBeVisible();
  await waitFor(() =>
    expect(held.calls).toEqual(["read", "save funding:luminate", "read"]),
  );
  expect(window.localStorage.getItem(KEY)).toBeNull();
});
