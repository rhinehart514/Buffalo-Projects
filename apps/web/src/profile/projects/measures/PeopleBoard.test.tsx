import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { PeopleBoard } from "./People";

import * as client from "@/services/http/clientRequest";
import { forgetOwnerReads } from "@/stores/ownerReads";

const answer = (projectId: string, ask: string) => ({
  handoffs: [
    {
      id: `h-${projectId}`,
      projectId,
      projectName: projectId,
      ask,
      state: "submitted",
      from: { kind: "person", id: "ana" },
      to: { kind: "person", id: "bo" },
      updatedAt: "2026-12-17T12:00:00.000Z",
    },
  ],
  canHandTo: [],
  closers: [],
  people: {
    bo: { name: "Bo", initials: "B", photo: null, handle: null },
  },
});

const board = (ids: readonly string[]) => (
  <PeopleBoard uid="ana" projectIds={ids} within={null} phone={false} />
);

beforeEach(() => {
  vi.restoreAllMocks();
  forgetOwnerReads();
});

it("leaves out a project that didn't load, and shows the rest at once on the way back", async () => {
  const request = vi
    .spyOn(client, "clientRequest")
    .mockImplementation(async (path) => {
      if (path.includes("/p2/")) {
        throw new Error("no");
      }
      return answer("p1", "Proofread the FAQ");
    });
  const first = render(board(["p1", "p2"]));
  expect(await screen.findByText("Proofread the FAQ")).toBeInTheDocument();
  first.unmount();

  render(board(["p1"]));
  expect(screen.getByText("Proofread the FAQ")).toBeInTheDocument();
  // Held, and still read again: two projects, then the one.
  expect(request).toHaveBeenCalledTimes(3);
});

it("offers another try when none of them load", async () => {
  const request = vi
    .spyOn(client, "clientRequest")
    .mockRejectedValueOnce(new Error("no"))
    .mockResolvedValue(answer("p1", "Proofread the FAQ"));
  render(board(["p1"]));
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Proofread the FAQ")).toBeInTheDocument();
  expect(request).toHaveBeenCalledTimes(2);
});
