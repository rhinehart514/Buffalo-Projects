import { scryptSync } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  cookie: undefined as string | undefined,
  find: vi.fn(),
  person: vi.fn(),
  config: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: () =>
    Promise.resolve({
      get: () => (mocks.cookie ? { value: mocks.cookie } : undefined),
    }),
}));
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: () => ({ doc: () => ({ get: mocks.config }) }),
    runTransaction: mocks.transaction,
  },
}));
vi.mock("@/community-commons/store", () => ({
  findPeople: mocks.find,
  readPerson: mocks.person,
  findRelevantPeople: mocks.find,
}));
import { authorized, issueSession, verifyPassword } from "../session";
import { GET as search } from "../../../app/datatest/api/people/route";
import { GET as detail } from "../../../app/datatest/api/people/[id]/route";
import { POST as login } from "../../../app/datatest/api/session/route";
import { POST as relevance } from "../../../app/datatest/api/search/route";
describe("Commons access boundary", () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    mocks.cookie = undefined;
    mocks.config.mockResolvedValue({
      data: () => ({
        salt: "test-only-salt",
        passwordHash: scryptSync(
          "test-only-password",
          "test-only-salt",
          64,
        ).toString("hex"),
        sessionSecret: "c".repeat(96),
      }),
    });
  });
  it("denies listing and detail without loading data", async () => {
    expect(
      (await search(new NextRequest("http://localhost/datatest/api/people")))
        .status,
    ).toBe(401);
    expect(
      (
        await detail(new Request("http://localhost"), {
          params: Promise.resolve({ id: "person_abc" }),
        })
      ).status,
    ).toBe(401);
    expect(mocks.find).not.toHaveBeenCalled();
    expect(mocks.person).not.toHaveBeenCalled();
  });
  it("protects paid relevance search before model or data access", async () => {
    const request = () =>
      new NextRequest("http://localhost/datatest/api/search", {
        method: "POST",
        headers: { origin: "http://localhost" },
        body: JSON.stringify({ query: "robotics", collector: "", page: 1 }),
      });
    expect((await relevance(request())).status).toBe(401);
    expect(mocks.find).not.toHaveBeenCalled();
    mocks.cookie = await issueSession();
    expect(
      (
        await relevance(
          new NextRequest("http://localhost/datatest/api/search", {
            method: "POST",
            headers: { origin: "https://elsewhere.example" },
          }),
        )
      ).status,
    ).toBe(403);
    expect(mocks.find).not.toHaveBeenCalled();
  });
  it("rejects a forged, altered or expired session", async () => {
    mocks.cookie = "1." + "a".repeat(32) + "." + "0".repeat(64);
    expect(await authorized()).toBe(false);
    const valid = await issueSession();
    mocks.cookie = valid;
    expect(await authorized()).toBe(true);
    mocks.cookie = valid.slice(0, -1) + (valid.endsWith("0") ? "1" : "0");
    expect(await authorized()).toBe(false);
    mocks.cookie = valid;
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 9 * 60 * 60 * 1000);
    expect(await authorized()).toBe(false);
  });
  it("checks the password hash", async () => {
    expect(await verifyPassword("wrong")).toBe(false);
    expect(await verifyPassword("test-only-password")).toBe(true);
  });
  it("rejects cross-origin login before touching the limiter", async () => {
    const response = await login(
      new NextRequest("http://localhost/datatest/api/session", {
        method: "POST",
        headers: { origin: "https://example.org" },
        body: JSON.stringify({ password: "test-only-password" }),
      }),
    );
    expect(response.status).toBe(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("fails closed when the shared limiter is unavailable", async () => {
    mocks.transaction.mockRejectedValue(new Error("offline"));
    const response = await login(
      new NextRequest("http://localhost/datatest/api/session", {
        method: "POST",
        headers: { origin: "http://localhost" },
        body: JSON.stringify({ password: "test-only-password" }),
      }),
    );
    expect(response.status).toBe(503);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
  it("rejects malformed search pagination after authorization", async () => {
    mocks.cookie = await issueSession();
    expect(
      (
        await search(
          new NextRequest("http://localhost/datatest/api/people?page=NaN"),
        )
      ).status,
    ).toBe(400);
    expect(mocks.find).not.toHaveBeenCalled();
  });
});
