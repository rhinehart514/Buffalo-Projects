import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HandoffScreen } from "../HandoffScreen";

import type { User } from "@/domain/authUser";
import { useAuthStore } from "@/stores/authStore";

const signedIn = useAuthStore.getState();

function signInAs(uid: string) {
  useAuthStore.setState({
    // SAFETY: the screen reads only the uid; the request helper asks for a token.
    user: { uid, getIdToken: async () => "t" } as User,
    initialized: true,
    initialize: async () => undefined,
  });
}

const handoff = {
  id: "h1",
  projectId: "p1",
  projectName: "Kiln",
  ask: "Glaze the mugs",
  detail: null,
  url: null,
  needsPerson: false,
  from: { kind: "agent", keyId: "k1", holderId: "ana", label: "koda" },
  to: { kind: "person", id: "bo" },
  state: "submitted",
  stateWords: "Suggested",
  history: [
    {
      state: "submitted",
      at: "2026-12-23T01:00:00.000Z",
      by: { kind: "agent", keyId: "k1", holderId: "ana", label: "koda" },
      message: null,
    },
  ],
  artifacts: [],
  consent: null,
  doneWhen: null,
  closesWhen: null,
  closedBy: null,
  evidence: null,
  rule: null,
  checkIn: { on: "2026-12-22", by: "2026-12-29", accepted: false },
  createdAt: "2026-12-23T01:00:00.000Z",
  updatedAt: "2026-12-23T01:00:00.000Z",
  open: true,
  link: "https://buffaloprojects.com/h/h1",
  turn: "yours",
  next: "",
  outside: false,
  canApprove: false,
  context: null,
  people: { ana: { name: "Ana" }, bo: { name: "Bo" } },
};

let sent: string[] = [];
beforeEach(() => {
  sent = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const moved = String(input).endsWith("/api/projects/p1/handoffs/h1");
      if (moved && init?.method === "PATCH") {
        sent.push(String(init.body));
      }
      return Response.json({ handoff });
    }),
  );
});
afterEach(() => {
  // Unmount first: a mounted screen would start the real sign-in it is given back.
  cleanup();
  useAuthStore.setState(signedIn);
  vi.unstubAllGlobals();
});

describe("a next step suggested from a check-in", () => {
  it("is accepted in the words of whoever it is for", async () => {
    signInAs("bo");
    const user = userEvent.setup();
    render(<HandoffScreen handoffId="h1" />);
    const words = await screen.findByLabelText("Next step, in your words");
    expect(
      screen.getByText(/^Suggested from the Dec 22 check-in/u),
    ).toBeInTheDocument();
    expect(screen.getByText("Dec 29")).toBeInTheDocument();
    await user.clear(words);
    await user.type(words, "Glaze six mugs");
    await user.click(screen.getByRole("button", { name: "Accept" }));
    await waitFor(() =>
      expect(sent).toEqual([
        JSON.stringify({ state: "working", ask: "Glaze six mugs" }),
      ]),
    );
  });

  it("is dropped in one press", async () => {
    signInAs("bo");
    const user = userEvent.setup();
    render(<HandoffScreen handoffId="h1" />);
    await user.click(await screen.findByRole("button", { name: "Drop it" }));
    await waitFor(() =>
      expect(sent).toEqual([JSON.stringify({ state: "failed" })]),
    );
  });

  it("can only be taken back by whoever's agent sent it", async () => {
    signInAs("ana");
    const user = userEvent.setup();
    render(<HandoffScreen handoffId="h1" />);
    const back = await screen.findByRole("button", { name: "Take it back" });
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
    await user.click(back);
    await waitFor(() =>
      expect(sent).toEqual([JSON.stringify({ state: "canceled" })]),
    );
  });
});
