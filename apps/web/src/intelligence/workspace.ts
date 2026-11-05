import { randomUUID } from "node:crypto";

import type { DiscoveryOutput } from "./contracts";
import { stateHash } from "./identity";
import {
  workspaceSchema,
  type IntelligenceWorkspace,
  type WorkspaceCommand,
} from "./workspaceContracts";

import { BuildForbidden, BuildInvalid } from "@/lib/operationErrors";

export function emptyWorkspace(
  ownerId: string,
  now: Date,
): IntelligenceWorkspace {
  return {
    schemaVersion: 1,
    ownerId,
    revision: 0,
    updatedAt: now.toISOString(),
    nextDueAt: "9999-12-31T00:00:00.000Z",
    intents: [],
    receipts: [],
    seen: [],
    outcomes: [],
    checkCursor: 0,
    externalBudget: { day: now.toISOString().slice(0, 10), reserved: 0 },
  };
}
export function applyWorkspaceCommand(
  current: IntelligenceWorkspace,
  command: WorkspaceCommand,
  now: Date,
): IntelligenceWorkspace {
  const next = globalThis.structuredClone(current);
  const time = now.toISOString();
  switch (command.action) {
    case "save": {
      const prior = command.id
        ? next.intents.find((intent) => intent.id === command.id)
        : undefined;
      if (command.id && !prior) {
        throw new BuildForbidden();
      }
      if (!prior && next.intents.length >= 20) {
        throw new BuildInvalid(
          "Keep at most 20 saved intentions. Remove one before adding another.",
        );
      }
      const intent = {
        id: prior?.id ?? randomUUID(),
        request: command.request,
        criteria: command.criteria,
        allowExternalProcessing: command.allowExternalProcessing,
        active: command.active,
        createdAt: prior?.createdAt ?? time,
        updatedAt: time,
        checkedAt: null,
      };
      next.intents = [
        ...next.intents.filter((value) => value.id !== intent.id),
        intent,
      ];
      break;
    }
    case "remove": {
      if (!next.intents.some((intent) => intent.id === command.id)) {
        throw new BuildForbidden();
      }
      next.intents = next.intents.filter((intent) => intent.id !== command.id);
      next.receipts = next.receipts.filter(
        (receipt) => receipt.intentId !== command.id,
      );
      next.outcomes = next.outcomes.filter(
        (outcome) => outcome.intentId !== command.id,
      );
      next.seen = next.seen.filter((item) => item.intentId !== command.id);
      break;
    }
    case "pause": {
      const intent = next.intents.find((value) => value.id === command.id);
      if (!intent) {
        throw new BuildForbidden();
      }
      intent.active = command.active;
      intent.updatedAt = time;
      break;
    }
    case "outcome": {
      const receipt = next.receipts.find(
        (value) => value.id === command.receiptId,
      );
      if (!receipt) {
        throw new BuildForbidden();
      }
      const prior = next.outcomes.find(
        (outcome) =>
          outcome.id === command.eventId ||
          (outcome.receiptId === command.receiptId &&
            outcome.action === command.outcome),
      );
      if (prior) {
        if (
          prior.receiptId !== command.receiptId ||
          prior.action !== command.outcome
        ) {
          throw new BuildInvalid("That outcome identifier is already in use");
        }
        return current;
      }
      if (command.outcome === "saved" || command.outcome === "dismissed") {
        receipt.status = command.outcome;
      }
      next.outcomes = [
        ...next.outcomes,
        {
          id: command.eventId,
          receiptId: receipt.id,
          intentId: receipt.intentId,
          action: command.outcome,
          evidence: "self_reported" as const,
          recordedAt: time,
        },
      ].slice(-200);
      break;
    }
    case "clear":
      return {
        ...emptyWorkspace(current.ownerId, now),
        revision: current.revision + 1,
        externalBudget: current.externalBudget,
      };
  }
  next.revision++;
  next.updatedAt = time;
  if (command.action !== "outcome") {
    next.nextDueAt = next.intents.some((intent) => intent.active)
      ? time
      : "9999-12-31T00:00:00.000Z";
  }
  return workspaceSchema.parse(next);
}
export function applyDiscovery(
  current: IntelligenceWorkspace,
  intentId: string,
  result: DiscoveryOutput,
  now: Date,
): IntelligenceWorkspace {
  const next = globalThis.structuredClone(current);
  const intent = next.intents.find((value) => value.id === intentId);
  if (!intent || !intent.active) {
    throw new BuildForbidden();
  }
  const seen = new Map(next.seen.map((item) => [item.id, item]));
  const intentVersion = stateHash([intent.id, intent.request, intent.criteria]);
  for (const match of result.matches) {
    const id = stateHash([
      intentVersion,
      match.record.id,
      match.record.version,
      result.policyVersion,
    ]);
    if (seen.has(id)) {
      continue;
    }
    seen.set(id, { id, intentId });
    next.receipts.push({
      id,
      intentId,
      recordId: match.record.id,
      recordVersion: match.record.version,
      discoveredAt: now.toISOString(),
      judgment: match.judgment,
      status: "new",
    });
  }
  intent.checkedAt = now.toISOString();
  next.receipts = next.receipts.slice(-100);
  next.seen = [...seen.values()].slice(-500);
  next.updatedAt = now.toISOString();
  next.nextDueAt = new Date(now.getTime() + 5 * 60_000).toISOString();
  next.checkCursor++;
  next.revision++;
  return workspaceSchema.parse(next);
}

export function isOutcomeReplay(
  current: IntelligenceWorkspace,
  command: WorkspaceCommand,
): boolean {
  if (command.action !== "outcome") {
    return false;
  }
  const collision = current.outcomes.find(
    (outcome) => outcome.id === command.eventId,
  );
  if (
    collision &&
    (collision.receiptId !== command.receiptId ||
      collision.action !== command.outcome)
  ) {
    throw new BuildInvalid("That outcome identifier is already in use");
  }
  return current.outcomes.some(
    (outcome) =>
      outcome.receiptId === command.receiptId &&
      outcome.action === command.outcome,
  );
}
