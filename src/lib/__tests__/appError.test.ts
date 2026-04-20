import { describe, expect, it } from "vitest";

import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  badRequest,
  forbidden,
  handleAppError,
  notFound,
  unauthorized,
} from "../appError";

describe("AppError subclasses", () => {
  it("BadRequestError attaches status 400 + details", () => {
    const e = new BadRequestError("BAD", "nope", { field: "email" });
    expect(e.status).toBe(400);
    expect(e.code).toBe("BAD");
    expect(e.details).toEqual({ field: "email" });
    expect(e.name).toBe("BadRequestError");
    expect(e).toBeInstanceOf(AppError);
  });

  it("UnauthorizedError defaults to 401 + AUTH_REQUIRED", () => {
    const e = new UnauthorizedError();
    expect(e.status).toBe(401);
    expect(e.code).toBe("AUTH_REQUIRED");
    expect(e.message).toBe("Authentication required");
  });

  it("ForbiddenError is 403", () => {
    const e = new ForbiddenError();
    expect(e.status).toBe(403);
    expect(e.code).toBe("FORBIDDEN");
  });

  it("NotFoundError is 404", () => {
    const e = new NotFoundError("THING_NOT_FOUND", "missing");
    expect(e.status).toBe(404);
    expect(e.code).toBe("THING_NOT_FOUND");
  });

  it("ConflictError is 409 with details", () => {
    const e = new ConflictError("DUP", "exists", { id: "a" });
    expect(e.status).toBe(409);
    expect(e.details).toEqual({ id: "a" });
  });

  it("RateLimitError is 429 with retryAfter in details", () => {
    const e = new RateLimitError(42);
    expect(e.status).toBe(429);
    expect(e.code).toBe("RATE_LIMITED");
    expect(e.details).toEqual({ retryAfter: 42 });
  });
});

describe("handleAppError", () => {
  it("maps AppError to its status + JSON body", async () => {
    const res = handleAppError(new NotFoundError("NF", "nope"));
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body).toEqual({ error: "nope", code: "NF" });
  });

  it("includes details when present", async () => {
    const res = handleAppError(new BadRequestError("X", "bad", { a: 1 }));
    const body = await res.json();
    expect(body).toEqual({ error: "bad", code: "X", details: { a: 1 } });
  });

  it("masks unknown errors as 500 INTERNAL_ERROR", async () => {
    const res = handleAppError(new Error("kaboom"));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toEqual({
      error: "Internal server error",
      code: "INTERNAL_ERROR",
    });
  });
});

describe("response helpers", () => {
  it("unauthorized()", async () => {
    const res = unauthorized();
    expect(res.status).toBe(401);
    expect((await res.json()).code).toBe("AUTH_REQUIRED");
  });

  it("forbidden() accepts custom message", async () => {
    const res = forbidden("nope");
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body).toEqual({ error: "nope", code: "FORBIDDEN" });
  });

  it("notFound()", async () => {
    const res = notFound();
    expect(res.status).toBe(404);
  });

  it("badRequest() carries details when provided", async () => {
    const res = badRequest("no good", "INVALID_INPUT", { field: "email" });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body).toEqual({
      error: "no good",
      code: "INVALID_INPUT",
      details: { field: "email" },
    });
  });
});
