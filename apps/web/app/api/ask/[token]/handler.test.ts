import { describe, expect, it } from "vitest";

import { createReadHandler, type ReadHandlerDependencies } from "./handler";
import * as route from "./route";

import type { EmployerReadView } from "@/organizations/employerRead";

const view: EmployerReadView = {
  organizationName: "Moog",
  asked: 1,
  questions: [
    {
      key: "cook",
      title: "Cook",
      why: "Up 70 days",
      answer: "filled",
      answeredAt: "2026-11-10T12:00:00.000Z",
    },
  ],
  expiresAt: "2026-12-10T12:00:00.000Z",
  askAgainDays: 30,
};

function setup(over: Partial<ReadHandlerDependencies> = {}) {
  const calls: Array<{ token: string; answers: unknown }> = [];
  const dependencies: ReadHandlerDependencies = {
    publish: (token, answers) => {
      calls.push({ token, answers });
      return Promise.resolve(
        token === "closed"
          ? { kind: "closed" as const }
          : { kind: "published" as const, view },
      );
    },
    rateLimit: () => Promise.resolve(null),
    trustedOrigin: () => true,
    ...over,
  };
  return { calls, handle: createReadHandler(dependencies) };
}

const post = (body: string) =>
  new Request("https://bp.test/api/ask/t", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
const answers = (value: Record<string, string | null>) =>
  post(JSON.stringify({ answers: value }));

describe("POST /api/ask/:token", () => {
  it("publishes the answers named and returns the screen as it now stands", async () => {
    const { handle, calls } = setup();
    const response = await handle(
      answers({ cook: "filled", "line cook": null }),
      "tok",
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ view });
    expect(calls).toEqual([
      { token: "tok", answers: { cook: "filled", "line cook": null } },
    ]);
  });

  it("refuses an answer it does not know, extra fields, and bad bodies", async () => {
    const { handle, calls } = setup();
    for (const body of [
      JSON.stringify({ answers: { cook: "maybe" } }),
      JSON.stringify({ answers: {}, extra: true }),
      JSON.stringify({ answers: [] }),
      JSON.stringify({ nothing: 1 }),
      "not json",
    ]) {
      expect((await handle(post(body), "tok")).status).toBe(400);
    }
    const tooMany = Object.fromEntries(
      Array.from({ length: 41 }, (_, i) => [`role ${i}`, "filled"]),
    );
    expect((await handle(answers(tooMany), "tok")).status).toBe(400);
    expect(calls).toEqual([]);
  });

  it("says a closed link is gone", async () => {
    const { handle } = setup();
    const response = await handle(answers({}), "closed");
    expect(response.status).toBe(410);
  });

  it("refuses a post from another site, and stops at the rate limit", async () => {
    const foreign = setup({ trustedOrigin: () => false });
    expect((await foreign.handle(answers({}), "tok")).status).toBe(403);
    expect(foreign.calls).toEqual([]);

    const limited = setup({
      rateLimit: () =>
        Promise.resolve(new Response("slow down", { status: 429 })),
    });
    expect((await limited.handle(answers({}), "tok")).status).toBe(429);
    expect(limited.calls).toEqual([]);
  });

  it("is wired as the route's POST", () => {
    expect(route.POST).toBeInstanceOf(Function);
    expect(route.dynamic).toBe("force-dynamic");
  });
});
