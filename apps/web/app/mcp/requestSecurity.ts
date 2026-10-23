import { PRODUCTION_SITE_ORIGINS } from "@/lib/productionOrigins";

export const PUBLIC_MCP_BODY_LIMIT = 65_536;

export class PublicMcpRequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "PublicMcpRequestError";
    this.status = status;
  }
}

export function publicMcpOrigins(): readonly string[] {
  const origins: string[] = [...PRODUCTION_SITE_ORIGINS];
  const configured = process.env["BUFFALO_MCP_ALLOWED_ORIGINS"];
  if (configured) {
    for (const value of configured.split(",").map((item) => item.trim()).filter(Boolean)) {
      const url = new URL(value);
      if (url.origin !== value || !["http:", "https:"].includes(url.protocol) || url.username || url.password) {
        throw new PublicMcpRequestError(503, "Public MCP origin configuration is invalid");
      }
      origins.push(value);
    }
  }
  return origins;
}

/** Missing Origin is normal for server-to-server clients; an invalid supplied Origin is not. */
export function assertPublicMcpOrigin(request: Request, allowed = publicMcpOrigins()): void {
  const origin = request.headers.get("Origin");
  if (origin === null) {
    return;
  }
  if (!allowed.includes(origin)) {
    throw new PublicMcpRequestError(403, "This request origin is not allowed");
  }
}

/** The SDK receives a bounded UTF-8 body, not an unbounded request stream. */
export async function boundedPublicMcpRequest(request: Request): Promise<Request> {
  const contentType = request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (contentType !== "application/json") {
    throw new PublicMcpRequestError(415, "Send application/json");
  }
  const declaredLength = request.headers.get("Content-Length");
  if (declaredLength !== null && (!/^\d+$/u.test(declaredLength) || Number(declaredLength) > PUBLIC_MCP_BODY_LIMIT)) {
    throw new PublicMcpRequestError(413, "MCP request body is too large");
  }
  const reader = request.body?.getReader();
  if (!reader) {
    throw new PublicMcpRequestError(400, "MCP request body is required");
  }
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) {
        break;
      }
      size += chunk.value.byteLength;
      if (size > PUBLIC_MCP_BODY_LIMIT) {
        await reader.cancel();
        throw new PublicMcpRequestError(413, "MCP request body is too large");
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    body += decoder.decode();
  } catch (error) {
    if (error instanceof PublicMcpRequestError) {
      throw error;
    }
    throw new PublicMcpRequestError(400, "MCP request must be valid UTF-8");
  } finally {
    reader.releaseLock();
  }
  return new Request(request.url, {
    method: request.method,
    headers: request.headers,
    signal: request.signal,
    body,
  });
}
