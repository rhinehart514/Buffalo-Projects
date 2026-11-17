// @vitest-environment node
import crypto from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { WaitlistEntry } from "./contracts";
import {
  createWaitlistLeaveToken,
  maskEmail,
  openWaitlistLeave,
  verifyWaitlistLeaveToken,
  waitlistLeavePath,
} from "./emailsLeave";

import { createBuildSeasonUnsubscribeToken } from "@/buildSeason/links";

const ID = "a".repeat(64);

const entry = (overrides: Partial<WaitlistEntry> = {}): WaitlistEntry => ({
  id: ID,
  email: "maker@example.com",
  uid: "u1",
  joinedAt: "2026-11-19T00:00:00.000Z",
  source: "film",
  prior: null,
  makingLink: null,
  makingSentence: null,
  startingFresh: false,
  organization: null,
  projectAt: null,
  admittedAt: null,
  admittedBy: null,
  removedAt: null,
  updatedAt: "2026-11-19T00:00:00.000Z",
  ...overrides,
});

beforeEach(() => {
  vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret");
});
afterEach(() => vi.unstubAllEnvs());

describe("waitlist leave token", () => {
  it("accepts a good token and gives back the entry id", () => {
    const token = createWaitlistLeaveToken(ID);
    expect(verifyWaitlistLeaveToken(token)).toBe(ID);
    expect(waitlistLeavePath(token)).toBe(`/beta/leave/${token}`);
  });

  it("rejects a tampered token", () => {
    const token = createWaitlistLeaveToken(ID);
    const [, signature] = token.split(".");
    expect(
      verifyWaitlistLeaveToken(`${"b".repeat(64)}.${signature}`),
    ).toBeNull();
    expect(verifyWaitlistLeaveToken(`${token}x`)).toBeNull();
    expect(verifyWaitlistLeaveToken(`${token}.extra`)).toBeNull();
    expect(verifyWaitlistLeaveToken(ID)).toBeNull();
    expect(verifyWaitlistLeaveToken("")).toBeNull();
  });

  it("rejects a token signed for another purpose or with another secret", () => {
    const otherPurpose = crypto
      .createHmac("sha256", "test-secret")
      .update(`alerts-unsubscribe:${ID}`)
      .digest("base64url");
    expect(verifyWaitlistLeaveToken(`${ID}.${otherPurpose}`)).toBeNull();
    expect(
      verifyWaitlistLeaveToken(
        createBuildSeasonUnsubscribeToken(`bs_${"c".repeat(40)}`),
      ),
    ).toBeNull();
    const token = createWaitlistLeaveToken(ID);
    vi.stubEnv("UNSUBSCRIBE_SECRET", "another-secret");
    expect(verifyWaitlistLeaveToken(token)).toBeNull();
  });

  it("refuses to sign without a secret or for something that is not an entry id", () => {
    expect(() => createWaitlistLeaveToken("maker@example.com")).toThrow();
    vi.stubEnv("UNSUBSCRIBE_SECRET", "");
    expect(() => createWaitlistLeaveToken(ID)).toThrow();
    expect(verifyWaitlistLeaveToken(`${ID}.anything`)).toBeNull();
  });
});

describe("maskEmail", () => {
  it("keeps the first letter and the domain", () => {
    expect(maskEmail("maker@example.com")).toBe("m***@example.com");
    expect(maskEmail("a@b.co")).toBe("a***@b.co");
    expect(maskEmail("nope")).toBe("***");
  });
});

describe("openWaitlistLeave", () => {
  it("never reads the store for a bad token", async () => {
    const read = vi.fn(async () => entry());
    expect(await openWaitlistLeave("forged.token", { read })).toEqual({
      kind: "invalid",
    });
    expect(read).not.toHaveBeenCalled();
  });

  it("names a waiting person by a masked address", async () => {
    const token = createWaitlistLeaveToken(ID);
    const read = vi.fn(async () => entry());
    expect(await openWaitlistLeave(token, { read })).toEqual({
      kind: "waiting",
      email: "m***@example.com",
    });
    expect(read).toHaveBeenCalledWith(ID);
  });

  it("tells someone already let in that they are in", async () => {
    const token = createWaitlistLeaveToken(ID);
    expect(
      await openWaitlistLeave(token, {
        read: async () => entry({ admittedAt: "2026-11-20T00:00:00.000Z" }),
      }),
    ).toEqual({ kind: "admitted", email: "m***@example.com" });
  });

  it("says a removed or deleted entry is not on the list", async () => {
    const token = createWaitlistLeaveToken(ID);
    expect(
      await openWaitlistLeave(token, {
        read: async () => entry({ removedAt: "2026-11-20T00:00:00.000Z" }),
      }),
    ).toEqual({ kind: "gone", email: "m***@example.com" });
    expect(await openWaitlistLeave(token, { read: async () => null })).toEqual({
      kind: "gone",
      email: null,
    });
  });
});
