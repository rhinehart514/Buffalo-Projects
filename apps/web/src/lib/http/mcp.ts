import { z } from "zod";

import { readJsonBody } from "./body";
import { jsonResponse, responseDecorator } from "./response";

export const MCP_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Authorization, Content-Type, MCP-Protocol-Version, MCP-Session-Id",
  "Access-Control-Expose-Headers": "MCP-Session-Id",
} as const;

export function mcpJsonRpcError(
  id: string | number | null,
  code: number,
  message: string,
  status: number,
  headers: HeadersInit = MCP_CORS_HEADERS,
): Response {
  return responseDecorator(headers)(
    jsonResponse({ jsonrpc: "2.0", id, error: { code, message } }, { status }),
  );
}

const envelopeSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    method: z.string().optional(),
  })
  .passthrough();

export async function mcpRequestEnvelope(request: Request): Promise<{
  id: string | number | null;
  method: string | null;
  batch: boolean;
}> {
  try {
    const value = await readJsonBody(request.clone());
    if (Array.isArray(value)) {
      return { id: null, method: null, batch: true };
    }
    const parsed = envelopeSchema.safeParse(value);
    return parsed.success
      ? {
          id: parsed.data.id ?? null,
          method: parsed.data.method ?? null,
          batch: false,
        }
      : { id: null, method: null, batch: false };
  } catch {
    return { id: null, method: null, batch: false };
  }
}
