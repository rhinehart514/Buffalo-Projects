// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { handleWaitlistLeave, type WaitlistLeaveDependencies } from "./handler";

import { logger } from "@/utils/logger";
import { createWaitlistLeaveToken } from "@/waitlist/emailsLeave";
import type { LeaveByLinkOutcome } from "@/waitlist/store";

const ID = "a".repeat(64);
const SITE = "https://buffaloprojects.test";

function call(
  token: string,
  overrides: Partial<WaitlistLeaveDependencies> = {},
  outcome: LeaveByLinkOutcome = "left",
) {
  const leave = vi.fn(async () => outcome);
  const dependencies: WaitlistLeaveDependencies = {
    isTrustedOrigin: () => true,
    limit: async () => null,
    leave,
    site: () => SITE,
    ...overrides,
  };
  const request = new Request(`${SITE}/api/waitlist/leave/${token}`, {
    method: "POST",
  });
  return {
    leave,
    response: handleWaitlistLeave(
      request,
      { params: Promise.resolve({ token }) },
      dependencies,
    ),
  };
}

beforeEach(() => {
  vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/waitlist/leave/:token", () => {
  it("removes the entry the token names and goes back to the page", async () => {
    const token = createWaitlistLeaveToken(ID);
    const { leave, response } = call(token);
    const result = await response;
    expect(result.status).toBe(303);
    expect(result.headers.get("location")).toBe(`${SITE}/beta/leave/${token}`);
    expect(leave).toHaveBeenCalledWith(ID);
  });

  it("goes back to the page for someone already in, changing nothing there", async () => {
    const token = createWaitlistLeaveToken(ID);
    const { response } = call(token, {}, "admitted");
    expect((await response).headers.get("location")).toBe(
      `${SITE}/beta/leave/${token}`,
    );
  });

  it("never touches the store for a forged token", async () => {
    const { leave, response } = call(`${ID}.forged`);
    expect((await response).status).toBe(303);
    expect(leave).not.toHaveBeenCalled();
  });

  it("refuses a post from another site", async () => {
    const { leave, response } = call(createWaitlistLeaveToken(ID), {
      isTrustedOrigin: () => false,
    });
    expect((await response).status).toBe(403);
    expect(leave).not.toHaveBeenCalled();
  });

  it("answers with the limiter's response when over budget", async () => {
    const { leave, response } = call(createWaitlistLeaveToken(ID), {
      limit: async () => new Response(null, { status: 429 }),
    });
    expect((await response).status).toBe(429);
    expect(leave).not.toHaveBeenCalled();
  });

  it("says it failed on the page when the store throws", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const token = createWaitlistLeaveToken(ID);
    const { response } = call(token, {
      leave: async () => {
        throw new Error("down");
      },
    });
    expect((await response).headers.get("location")).toBe(
      `${SITE}/beta/leave/${token}?failed=1`,
    );
  });
});
