import { describe, expect, it, vi } from "vitest";

import {
  CannotRemove,
  removeProject,
  type RemoveDependencies,
} from "./removeProject";
import { askOf, viewOf } from "./waitingFixtures";

const AT = "2026-11-24T15:00:00.000Z";

function deps(over: Partial<RemoveDependencies> = {}) {
  const calls: string[] = [];
  const base: RemoveDependencies = {
    authority: vi.fn(async () => ({
      isStorageOwner: true,
      coOwners: 0,
      title: "AUDIT Mural",
    })),
    listAsks: vi.fn(async () => [
      askOf({ id: "draft" }),
      askOf({ id: "live", publication: "published", approvedAt: AT }),
      askOf({ id: "gone", publication: "withdrawn" }),
      askOf({ id: "done", lifecycle: "resolved" }),
    ]),
    withdrawAsk: vi.fn(async (ask) => {
      calls.push(`withdraw ask ${ask.id}`);
    }),
    listEngagements: vi.fn(async () => [
      // The owner asked Dan to confirm: taken back.
      viewOf({
        id: "mine",
        proposal: { side: "project", actorId: "dev", message: "", at: AT },
      }),
      // Maya asked the owner: declined.
      viewOf({ id: "theirs" }),
      // Both confirmed: left to the page rules.
      viewOf({ id: "confirmed", state: "active" }),
    ]),
    settle: vi.fn(async (view, action) => {
      calls.push(`${action} ${view.id}`);
    }),
    linkedEntry: vi.fn(async () => "link/named-audit-mural"),
    removeEntry: vi.fn(async (id) => {
      calls.push(`remove entry ${id}`);
    }),
    deleteProject: vi.fn(async (id) => {
      calls.push(`delete ${id}`);
    }),
    ...over,
  };
  return { deps: base, calls };
}

describe("removing a project", () => {
  it("withdraws its open asks and waiting credit requests, then deletes it", async () => {
    const { deps: d, calls } = deps();
    await removeProject("puck", d);
    expect(calls).toEqual([
      "withdraw ask draft",
      "withdraw ask live",
      "withdraw mine",
      "decline theirs",
      "remove entry link/named-audit-mural",
      "delete puck",
    ]);
  });

  it("refuses a co-owner, who didn't start it, before touching anything", async () => {
    const { deps: d, calls } = deps({
      authority: vi.fn(async () => ({
        isStorageOwner: false,
        coOwners: 1,
        title: "Mural",
      })),
    });
    await expect(removeProject("puck", d)).rejects.toMatchObject({
      status: 403,
    });
    expect(calls).toEqual([]);
    expect(d.listAsks).not.toHaveBeenCalled();
  });

  it("waits while others co-own it, withdrawing nothing", async () => {
    const { deps: d, calls } = deps({
      authority: vi.fn(async () => ({
        isStorageOwner: true,
        coOwners: 1,
        title: "Mural",
      })),
    });
    await expect(removeProject("puck", d)).rejects.toThrow(
      /Remove them from it first/,
    );
    expect(calls).toEqual([]);
  });

  it("refuses a stranger, for whom the project isn't there", async () => {
    const { deps: d, calls } = deps({ authority: vi.fn(async () => null) });
    const refused = removeProject("puck", d);
    await expect(refused).rejects.toBeInstanceOf(CannotRemove);
    await expect(refused).rejects.toMatchObject({ status: 404 });
    expect(calls).toEqual([]);
  });

  it("stops before the delete when a step fails partway", async () => {
    const { deps: d, calls } = deps({
      settle: vi.fn(async (view) => {
        if (view.id === "theirs") {
          throw new Error("revision moved");
        }
        calls.push(`withdraw ${view.id}`);
      }),
    });
    await expect(removeProject("puck", d)).rejects.toThrow("revision moved");
    expect(calls).toEqual([
      "withdraw ask draft",
      "withdraw ask live",
      "withdraw mine",
    ]);
    expect(d.removeEntry).not.toHaveBeenCalled();
    expect(d.deleteProject).not.toHaveBeenCalled();
  });
});
