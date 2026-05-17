import { NextResponse } from "next/server";

/**
 * Typed service-layer errors. Services throw these; API handlers map them
 * to HTTP responses. Any non-AppError thrown from a service becomes a 500
 * with a generic message (details logged server-side).
 *
 * Error `code` is a stable identifier that the frontend maps to user-facing
 * copy — never change an existing code, add a new one instead.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

export class BadRequestError extends AppError {
  constructor(
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(400, code, message, details);
    this.name = "BadRequestError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(code = "AUTH_REQUIRED", message = "Authentication required") {
    super(401, code, message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(code = "FORBIDDEN", message = "Forbidden") {
    super(403, code, message);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends AppError {
  constructor(code: string, message: string) {
    super(404, code, message);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends AppError {
  constructor(
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(409, code, message, details);
    this.name = "ConflictError";
  }
}

export class RateLimitError extends AppError {
  constructor(retryAfterSeconds: number) {
    super(429, "RATE_LIMITED", "Too many requests", {
      retryAfter: retryAfterSeconds,
    });
    this.name = "RateLimitError";
  }
}

/** Wrap a handler body; map thrown AppError → structured JSON response. */
export function handleAppError(err: unknown): NextResponse {
  if (err instanceof AppError) {
    const body: Record<string, unknown> = {
      error: err.message,
      code: err.code,
    };
    if (err.details) {
      body["details"] = err.details;
    }
    return NextResponse.json(body, { status: err.status });
  }
  // Unknown error — don't leak internals.
  return NextResponse.json(
    { error: "Internal server error", code: "INTERNAL_ERROR" },
    { status: 500 },
  );
}

// ── Response helpers for route handlers ─────────────────────────────
export const unauthorized = (message = "Authentication required") =>
  NextResponse.json({ error: message, code: "AUTH_REQUIRED" }, { status: 401 });

export const forbidden = (message = "Forbidden") =>
  NextResponse.json({ error: message, code: "FORBIDDEN" }, { status: 403 });

export const notFound = (message = "Not found") =>
  NextResponse.json({ error: message, code: "NOT_FOUND" }, { status: 404 });

export const badRequest = (
  message: string,
  code = "BAD_REQUEST",
  details?: Record<string, unknown>,
) => {
  const body: Record<string, unknown> = { error: message, code };
  if (details) {
    body["details"] = details;
  }
  return NextResponse.json(body, { status: 400 });
};
