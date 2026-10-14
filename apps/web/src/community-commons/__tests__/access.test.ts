import { scryptSync } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createCommonsHttp } from "../http";
import { createCommonsAccess } from "../session";
import type { CommonsStore } from "../store";

const config = {
  salt: "test-only-salt",
  passwordHash: scryptSync("test-only-password", "test-only-salt", 64).toString(
    "hex",
  ),
  sessionSecret: "c".repeat(96),
};

function setup() {
  let cookie: string | undefined;
  const transaction = vi.fn<Firestore["runTransaction"]>();
  const implementation = {
    collection: () => ({
      doc: () => ({ get: async () => ({ data: () => config }) }),
    }),
    runTransaction: transaction,
  };
  // SAFETY: The access gate reads only collection().doc().get() and runs the
  // limiter through runTransaction, both provided above.
  const database = implementation as Firestore;
  const access = createCommonsAccess(database, async () => cookie);
  const store = {
    findPeople: vi.fn<CommonsStore["findPeople"]>(),
    readPerson: vi.fn<CommonsStore["readPerson"]>(),
    findRelevantPeople: vi.fn<CommonsStore["findRelevantPeople"]>(),
  };
  return {
    access,
    store,
    transaction,
    http: createCommonsHttp(access, store),
    setCookie: (value: string | undefined) => {
      cookie = value;
    },
  };
}

describe("Commons access boundary", () => {
  let context: ReturnType<typeof setup>;
  beforeEach(() => {
    vi.useRealTimers();
    context = setup();
  });
  it("denies listing and detail without loading data", async () => {
    const { http, store } = context;
    expect(
      (
        await http.listPeople(
          new NextRequest("http://localhost/datatest/api/people"),
        )
      ).status,
    ).toBe(401);
    expect((await http.readPerson("person_abc")).status).toBe(401);
    expect(store.findPeople).not.toHaveBeenCalled();
    expect(store.readPerson).not.toHaveBeenCalled();
  });
  it("protects paid relevance search before model or data access", async () => {
    const { http, store, access, setCookie } = context;
    const request = () =>
      new NextRequest("http://localhost/datatest/api/search", {
        method: "POST",
        headers: { origin: "http://localhost" },
        body: JSON.stringify({ query: "robotics", collector: "", page: 1 }),
      });
    expect((await http.searchRelevant(request())).status).toBe(401);
    expect(store.findRelevantPeople).not.toHaveBeenCalled();
    setCookie(await access.issueSession());
    expect(
      (
        await http.searchRelevant(
          new NextRequest("http://localhost/datatest/api/search", {
            method: "POST",
            headers: { origin: "https://elsewhere.example" },
          }),
        )
      ).status,
    ).toBe(403);
    expect(store.findRelevantPeople).not.toHaveBeenCalled();
  });
  it("rejects a forged, altered or expired session", async () => {
    const { access, setCookie } = context;
    setCookie("1." + "a".repeat(32) + "." + "0".repeat(64));
    expect(await access.authorized()).toBe(false);
    const valid = await access.issueSession();
    setCookie(valid);
    expect(await access.authorized()).toBe(true);
    setCookie(valid.slice(0, -1) + (valid.endsWith("0") ? "1" : "0"));
    expect(await access.authorized()).toBe(false);
    setCookie(valid);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 9 * 60 * 60 * 1000);
    expect(await access.authorized()).toBe(false);
  });
  it("checks the password hash", async () => {
    const { access } = context;
    expect(await access.verifyPassword("wrong")).toBe(false);
    expect(await access.verifyPassword("test-only-password")).toBe(true);
  });
  it("rejects cross-origin login before touching the limiter", async () => {
    const { http, transaction } = context;
    const response = await http.signIn(
      new NextRequest("http://localhost/datatest/api/session", {
        method: "POST",
        headers: { origin: "https://example.org" },
        body: JSON.stringify({ password: "test-only-password" }),
      }),
    );
    expect(response.status).toBe(403);
    expect(transaction).not.toHaveBeenCalled();
  });
  it("limits each client without a site-wide lockout", async () => {
    const stored = new Map<string, Record<string, unknown>>();
    const database = {
      collection: () => ({
        doc: (id: string) => ({
          id,
          get: async () => ({ data: () => config }),
        }),
      }),
      runTransaction: async (
        run: (tx: {
          get: (ref: {
            id: string;
          }) => Promise<{ get: (f: string) => unknown }>;
          set: (ref: { id: string }, value: Record<string, unknown>) => void;
        }) => Promise<boolean>,
      ) =>
        run({
          get: async (ref) => ({ get: (field) => stored.get(ref.id)?.[field] }),
          set: (ref, value) => {
            stored.set(ref.id, value);
          },
        }),
    };
    // SAFETY: allowAttempt uses only collection().doc() and a transaction's
    // get/set, all provided above.
    const access = createCommonsAccess(database as unknown as Firestore);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(await access.allowAttempt("ip:attacker")).toBe(true);
    }
    expect(await access.allowAttempt("ip:attacker")).toBe(false);

    // Many strangers spending their own attempts never block an invitee.
    for (let stranger = 0; stranger < 40; stranger += 1) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        await access.allowAttempt(`ip:stranger-${stranger}`);
      }
    }
    expect(await access.allowAttempt("ip:invitee")).toBe(true);
  });
  it("fails closed when the shared limiter is unavailable", async () => {
    const { http, transaction } = context;
    transaction.mockRejectedValue(new Error("offline"));
    const response = await http.signIn(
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
    const { http, store, access, setCookie } = context;
    setCookie(await access.issueSession());
    expect(
      (
        await http.listPeople(
          new NextRequest("http://localhost/datatest/api/people?page=NaN"),
        )
      ).status,
    ).toBe(400);
    expect(store.findPeople).not.toHaveBeenCalled();
  });
});
