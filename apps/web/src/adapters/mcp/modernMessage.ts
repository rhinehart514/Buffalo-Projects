import type { Result } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

/** What MCP 2026-07-28 sends and is answered, for modern.ts and what it hands to. */

export type RpcId = string | number;

interface RpcError {
  readonly code: number;
  readonly message: string;
  readonly data?: unknown;
}

/** An answer before its envelope. */
export type ModernAnswer =
  | { readonly result: Result }
  | { readonly error: RpcError; readonly status?: number };

export const messageSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string(),
  params: z
    .looseObject({ _meta: z.looseObject({}).optional() })
    .optional()
    .default({}),
});
export type Message = z.infer<typeof messageSchema>;
