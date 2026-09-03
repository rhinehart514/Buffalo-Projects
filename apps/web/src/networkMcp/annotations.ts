import type { ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";

/**
 * MCP annotations are client-facing hints only. Authorization and mutation
 * behavior remain server-enforced in the command service.
 */
export const PUBLIC_NETWORK_READ_ANNOTATIONS = Object.freeze({
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} satisfies ToolAnnotations);

export const NETWORK_PREVIEW_ANNOTATIONS = Object.freeze({
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} satisfies ToolAnnotations);

export const NETWORK_COMMIT_ANNOTATIONS = Object.freeze({
  readOnlyHint: false,
  // A generic commit may close or withdraw a resource, so clients receive the
  // conservative hint. The command schema still requires explicit confirmation.
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
} satisfies ToolAnnotations);

export const NETWORK_MCP_TOOL_ANNOTATIONS = Object.freeze({
  publicRead: PUBLIC_NETWORK_READ_ANNOTATIONS,
  preview: NETWORK_PREVIEW_ANNOTATIONS,
  commit: NETWORK_COMMIT_ANNOTATIONS,
});
