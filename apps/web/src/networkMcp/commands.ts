import { createHash } from "node:crypto";

import { z } from "zod";

import type {
  AuthenticatedMcpPrincipal,
  NetworkGrant,
  NetworkGrantRole,
  ResourceGrantResolver,
} from "./authorization";
import {
  networkMcpCommandSchema,
  networkMcpCommitInputSchema,
  networkMcpPreviewOutputSchema,
  networkMcpCommitOutputSchema,
  networkResourceRefSchema,
  type NetworkMcpCommand,
  type NetworkMcpCommitInput,
  type NetworkMcpCommitOutput,
  type NetworkMcpPreviewInput,
  type NetworkMcpPreviewOutput,
  type NetworkResourceRef,
  type NetworkRevision,
} from "./contracts";

export const commandRequestIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/u);

export const commandPreviewTtlSecondsSchema = z
  .number()
  .int()
  .min(1)
  .max(15 * 60);

export interface NetworkMcpCommandContext {
  readonly principal: AuthenticatedMcpPrincipal;
  readonly requestId: string;
  readonly now: Date;
}

export interface NetworkMcpPreviewService {
  preview(
    input: NetworkMcpPreviewInput,
    context: NetworkMcpCommandContext,
  ): Promise<NetworkMcpPreviewOutput>;
}

export interface NetworkMcpCommitService {
  commit(
    input: NetworkMcpCommitInput,
    context: NetworkMcpCommandContext,
  ): Promise<NetworkMcpCommitOutput>;
}

export interface NetworkMcpCommandService
  extends NetworkMcpPreviewService, NetworkMcpCommitService {}

export interface NetworkRevisionStore {
  getCurrentRevision(resource: NetworkResourceRef): Promise<number>;
  appendIfCurrent(input: {
    readonly resource: NetworkResourceRef;
    readonly expectedRevision: number;
    readonly revision: NetworkRevision;
  }): Promise<{
    readonly committed: boolean;
    readonly currentRevision: number;
  }>;
}

export interface NetworkIdempotencyRecord {
  readonly resource: NetworkResourceRef;
  readonly subject: string;
  readonly key: string;
  readonly fingerprint: string;
  readonly status: "reserved" | "committed" | "failed";
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly result?: NetworkMcpCommitOutput;
}

/** Reserve and complete are expected to be atomic in the backing store. */
export interface NetworkIdempotencyStore {
  get(input: {
    readonly resource: NetworkResourceRef;
    readonly subject: string;
    readonly key: string;
  }): Promise<NetworkIdempotencyRecord | null>;
  reserve(input: {
    readonly resource: NetworkResourceRef;
    readonly subject: string;
    readonly key: string;
    readonly fingerprint: string;
    readonly expiresAt: string;
  }): Promise<{
    readonly created: boolean;
    readonly record: NetworkIdempotencyRecord;
  }>;
  complete(input: {
    readonly resource: NetworkResourceRef;
    readonly subject: string;
    readonly key: string;
    readonly fingerprint: string;
    readonly result: NetworkMcpCommitOutput;
  }): Promise<void>;
}

export interface NetworkCommandAuthorization {
  readonly grant: NetworkGrant;
  readonly role: NetworkGrantRole;
}

export interface NetworkCommandDependencies {
  readonly grantResolver: ResourceGrantResolver;
  readonly revisions: NetworkRevisionStore;
  readonly idempotency: NetworkIdempotencyStore;
}

/** Parse a command again at the service boundary, even if an MCP SDK parsed it. */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- MCP command input is parsed again at the service boundary.
export function parseNetworkMcpCommand(value: unknown): NetworkMcpCommand {
  return networkMcpCommandSchema.parse(value);
}

/**
 * Canonical JSON used for idempotency and preview binding. It accepts only
 * JSON values, sorts object keys, and preserves array order.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Canonicalization validates arbitrary command data before hashing.
export function canonicalizeNetworkJson(value: unknown): string {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError("Canonical JSON does not support non-finite numbers");
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((entry) => canonicalizeNetworkJson(entry)).join(",")}]`;
  }
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    const prototype: unknown = Object.getPrototypeOf(record);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError("Canonical JSON requires plain objects");
    }
    return `{${Object.keys(record)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${canonicalizeNetworkJson(record[key])}`,
      )
      .join(",")}}`;
  }
  throw new TypeError("Canonical JSON does not support this value");
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Hashing delegates arbitrary command data to the canonical JSON validator.
export function sha256NetworkJson(value: unknown): string {
  return createHash("sha256")
    .update(canonicalizeNetworkJson(value), "utf8")
    .digest("hex");
}

/** The idempotency fingerprint binds the caller, resource, command, and revision precondition. */
export function fingerprintNetworkCommand(input: {
  readonly subject: string;
  readonly command: NetworkMcpCommand;
  readonly expectedRevision: number;
  readonly idempotencyKey: string;
}): string {
  return sha256NetworkJson({
    subject: input.subject,
    command: input.command,
    expectedRevision: input.expectedRevision,
    idempotencyKey: input.idempotencyKey,
  });
}

export type NetworkPublicImpact =
  | "none"
  | "projection"
  | "publication"
  | "withdrawal";

/** Every command has an explicit public-impact class for confirmation UX and invalidation. */
export function publicImpactForNetworkCommand(
  command: NetworkMcpCommand,
): NetworkPublicImpact {
  switch (command.operation) {
    case "organization.update":
    case "organization.connect_source":
    case "space.update":
    case "cohort.update":
      return "projection";
    case "organization.publish":
      return "publication";
    case "space.lifecycle":
      return command.status === "closed" ? "withdrawal" : "publication";
    case "cohort.close":
      return "withdrawal";
    case "organization.grant":
    case "organization.invite":
    case "space.accept_request":
    case "space.grant":
    case "space.invite":
    case "cohort.invite":
    case "cohort.grant":
    case "cohort.request_space":
      return "none";
  }
}

/**
 * A commit must be tied to the exact preview and expected revision. Services
 * still repeat these checks transactionally immediately before writing.
 */
export function validateNetworkCommitBinding(input: {
  readonly commit: NetworkMcpCommitInput;
  readonly preview: NetworkMcpPreviewOutput;
  readonly now?: Date;
}):
  | { readonly valid: true }
  | { readonly valid: false; readonly reason: string } {
  const commit = networkMcpCommitInputSchema.parse(input.commit);
  const preview = networkMcpPreviewOutputSchema.parse(input.preview);
  if (commit.confirmation !== true) {
    return { valid: false, reason: "explicit confirmation is required" };
  }
  if (commit.previewId !== preview.previewId) {
    return { valid: false, reason: "preview does not match" };
  }
  if (commit.previewDigest !== preview.previewDigest) {
    return { valid: false, reason: "preview digest does not match" };
  }
  if (commit.expectedRevision !== preview.baseRevision) {
    return {
      valid: false,
      reason: "revision precondition does not match preview",
    };
  }
  if (
    commit.command.resource.kind !== preview.resource.kind ||
    commit.command.resource.id !== preview.resource.id ||
    commit.command.operation !== preview.operation
  ) {
    return { valid: false, reason: "command does not match preview" };
  }
  const nowMs = (input.now ?? new Date()).getTime();
  if (Date.parse(preview.expiresAt) <= nowMs) {
    return { valid: false, reason: "preview has expired" };
  }
  return { valid: true };
}

/** Validate a result before returning it through MCP or another adapter. */
export function parseNetworkMcpPreviewOutput(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Model-visible output is parsed before returning through an adapter.
  value: unknown,
): NetworkMcpPreviewOutput {
  return networkMcpPreviewOutputSchema.parse(value);
}

export function parseNetworkMcpCommitOutput(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Model-visible output is parsed before returning through an adapter.
  value: unknown,
): NetworkMcpCommitOutput {
  return networkMcpCommitOutputSchema.parse(value);
}

export { networkResourceRefSchema };
