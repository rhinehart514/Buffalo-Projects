import { createHash } from "node:crypto";

import type { AuthenticatedMcpPrincipal } from "./authorization";
import {
  networkMcpCommitInputSchema,
  networkMcpPreviewOutputSchema,
  networkMcpCommitOutputSchema,
  networkResourceRefSchema,
  type NetworkMcpCommitInput,
  type NetworkMcpCommitOutput,
  type NetworkMcpPreviewInput,
  type NetworkMcpPreviewOutput,
} from "./contracts";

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
