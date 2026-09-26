import { describe, expect, it } from "vitest";

import { discover } from "./discover";
import {
  applyDiscovery,
  applyWorkspaceCommand,
  emptyWorkspace,
  isOutcomeReplay,
} from "./workspace";
import { workspaceCommandSchema } from "./workspaceContracts";
import {
  fixtureInput,
  fixtureReader,
  fixtureRecord,
  fixtureTime,
} from "./tests/fixtures";

function saved() {
  return applyWorkspaceCommand(
    emptyWorkspace("synthetic-owner", fixtureTime),
    workspaceCommandSchema.parse({
      action: "save",
      expectedRevision: 0,
      request: fixtureInput.request,
    }),
    fixtureTime,
  );
}
async function checked() {
  const workspace = saved();
  const result = await discover(fixtureInput, {
    reader: fixtureReader(),
    now: () => fixtureTime,
  });
  return {
    workspace: applyDiscovery(
      workspace,
      workspace.intents[0]!.id,
      result,
      fixtureTime,
    ),
    result,
  };
}
describe("private intention and outcome state", () => {
  it("saves an explicit intention privately, with external processing off", () => {
    const workspace = saved();
    expect(workspace.revision).toBe(1);
    expect(workspace.intents[0]?.allowExternalProcessing).toBe(false);
    expect(workspace.intents[0]?.active).toBe(true);
    expect(workspace.nextDueAt).toBe(fixtureTime.toISOString());
  });
  it("bounds the number of intentions", () => {
    let workspace = emptyWorkspace("synthetic-owner", fixtureTime);
    for (let index = 0; index < 20; index++) {
      workspace = applyWorkspaceCommand(
        workspace,
        workspaceCommandSchema.parse({
          action: "save",
          expectedRevision: index,
          request: `Synthetic intention ${index}`,
        }),
        fixtureTime,
      );
    }
    expect(() =>
      applyWorkspaceCommand(
        workspace,
        workspaceCommandSchema.parse({
          action: "save",
          expectedRevision: 20,
          request: "One too many",
        }),
        fixtureTime,
      ),
    ).toThrow("20");
  });
  it("updates a known intention instead of minting another", () => {
    const workspace = saved();
    const next = applyWorkspaceCommand(
      workspace,
      workspaceCommandSchema.parse({
        action: "save",
        id: workspace.intents[0]!.id,
        expectedRevision: 1,
        request: "Learn embedded systems",
      }),
      fixtureTime,
    );
    expect(next.intents).toHaveLength(1);
    expect(next.intents[0]?.createdAt).toBe(workspace.intents[0]?.createdAt);
    expect(next.intents[0]?.request).toBe("Learn embedded systems");
    expect(() =>
      applyWorkspaceCommand(
        workspace,
        workspaceCommandSchema.parse({
          action: "save",
          id: "someone-elses-id",
          expectedRevision: 1,
          request: "Unauthorized edit",
        }),
        fixtureTime,
      ),
    ).toThrow();
  });
  it("stores references and judgments, not copies of published private-owner text", async () => {
    const { workspace } = await checked();
    expect(workspace.receipts.length).toBeGreaterThan(0);
    expect(JSON.stringify(workspace)).not.toContain(
      "Synthetic fixture. A published request",
    );
    expect(workspace.receipts[0]).not.toHaveProperty("title");
    expect(workspace.receipts[0]).not.toHaveProperty("summary");
  });
  it("deduplicates repeated checks of an unchanged source version", async () => {
    const { workspace, result } = await checked();
    const repeat = applyDiscovery(
      workspace,
      workspace.intents[0]!.id,
      result,
      new Date("2026-09-22T16:00:00.000Z"),
    );
    expect(repeat.receipts).toHaveLength(workspace.receipts.length);
    expect(repeat.seen).toHaveLength(workspace.seen.length);
  });
  it("creates a new receipt when the published content meaningfully changes", async () => {
    const { workspace } = await checked();
    const result = await discover(fixtureInput, {
      reader: fixtureReader([
        fixtureRecord({
          summary: "CAD hardware fabrication request has changed.",
        }),
      ]),
      now: () => fixtureTime,
    });
    const next = applyDiscovery(
      workspace,
      workspace.intents[0]!.id,
      result,
      fixtureTime,
    );
    expect(next.receipts).toHaveLength(workspace.receipts.length + 1);
  });
  it("does not refresh a paused or removed intention", async () => {
    const { workspace, result } = await checked();
    const paused = applyWorkspaceCommand(
      workspace,
      workspaceCommandSchema.parse({
        action: "pause",
        expectedRevision: workspace.revision,
        id: workspace.intents[0]!.id,
        active: false,
      }),
      fixtureTime,
    );
    expect(paused.nextDueAt.startsWith("9999")).toBe(true);
    expect(() =>
      applyDiscovery(paused, paused.intents[0]!.id, result, fixtureTime),
    ).toThrow();
  });
  it("keeps outcomes explicitly self-reported and idempotent by receipt plus action", async () => {
    const { workspace } = await checked();
    const command = workspaceCommandSchema.parse({
      action: "outcome",
      expectedRevision: workspace.revision,
      eventId: "outcome-fixture",
      receiptId: workspace.receipts[0]!.id,
      outcome: "attended",
    });
    const next = applyWorkspaceCommand(workspace, command, fixtureTime);
    expect(next.outcomes[0]?.evidence).toBe("self_reported");
    expect(isOutcomeReplay(next, command)).toBe(true);
    const retry = workspaceCommandSchema.parse({
      ...command,
      eventId: "different-id-same-report",
    });
    expect(
      applyWorkspaceCommand(next, retry, fixtureTime).outcomes,
    ).toHaveLength(1);
    expect(next.nextDueAt).toBe(workspace.nextDueAt);
  });
  it("rejects outcome identity collisions and fabricated match references", async () => {
    const { workspace } = await checked();
    const command = workspaceCommandSchema.parse({
      action: "outcome",
      expectedRevision: workspace.revision,
      eventId: "same-id",
      receiptId: workspace.receipts[0]!.id,
      outcome: "saved",
    });
    const next = applyWorkspaceCommand(workspace, command, fixtureTime);
    expect(() =>
      isOutcomeReplay(
        next,
        workspaceCommandSchema.parse({ ...command, outcome: "applied" }),
      ),
    ).toThrow("already in use");
    expect(() =>
      applyWorkspaceCommand(
        workspace,
        workspaceCommandSchema.parse({ ...command, receiptId: "invented" }),
        fixtureTime,
      ),
    ).toThrow();
  });
  it("removes all retained context for an intention, including seen fingerprints", async () => {
    const { workspace } = await checked();
    const withOldFingerprint = {
      ...workspace,
      seen: [
        ...workspace.seen,
        { id: "older-evicted-receipt", intentId: workspace.intents[0]!.id },
      ],
    };
    const next = applyWorkspaceCommand(
      withOldFingerprint,
      workspaceCommandSchema.parse({
        action: "remove",
        expectedRevision: workspace.revision,
        id: workspace.intents[0]!.id,
      }),
      fixtureTime,
    );
    expect(next.intents).toHaveLength(0);
    expect(next.receipts).toHaveLength(0);
    expect(next.seen).toHaveLength(0);
    expect(next.outcomes).toHaveLength(0);
  });
  it("clears private content without resetting the external-spend guard", async () => {
    const { workspace } = await checked();
    const current = {
      ...workspace,
      externalBudget: { day: "2026-09-22", reserved: 20 },
    };
    const cleared = applyWorkspaceCommand(
      current,
      workspaceCommandSchema.parse({
        action: "clear",
        expectedRevision: current.revision,
      }),
      fixtureTime,
    );
    expect(cleared.intents).toHaveLength(0);
    expect(cleared.receipts).toHaveLength(0);
    expect(cleared.externalBudget.reserved).toBe(20);
  });
  it("does not accept owner IDs or unbounded hidden state from client commands", () => {
    expect(
      workspaceCommandSchema.safeParse({
        action: "save",
        expectedRevision: 0,
        request: "CAD",
        ownerId: "victim",
      }).success,
    ).toBe(false);
    expect(
      workspaceCommandSchema.safeParse({
        action: "outcome",
        expectedRevision: 0,
        eventId: "../outside",
        receiptId: "ok",
        outcome: "saved",
      }).success,
    ).toBe(false);
  });
});
