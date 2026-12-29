import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";

import { POST } from "./route";

import { planSchema } from "@/plan/contracts";

const ask = <T>(body: T) =>
  POST(
    new Request("https://buffaloprojects.test/api/first-sale", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.stubEnv("FIRST_SALE_OPEN", "1");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

it("isn’t there until the gate is open", async () => {
  vi.stubEnv("FIRST_SALE_OPEN", "");
  expect((await ask({ product: "crafts" })).status).toBe(404);
});

it("refuses what it can’t read, and anything it didn’t ask for", async () => {
  const held = {
    key: "step:tax",
    title: "Tax",
    organization: "State",
    askedOn: "2026-12-01",
    said: null,
    answeredOn: null,
  };
  for (const body of [
    {},
    { product: "spaceships" },
    { product: "crafts", by: "soon" },
    { product: "crafts", uid: "someone" },
    { product: "crafts", answers: Array(101).fill(held) },
  ]) {
    expect((await ask(body)).status).toBe(400);
  }
});

it("answers a plan where every step links the page that says so", async () => {
  const response = await ask({ product: "sauce", by: "2027-05-01" });
  expect(response.status).toBe(200);
  const { plan } = z.object({ plan: planSchema }).parse(await response.json());
  const steps = plan.ways.flatMap((way) => way.steps);
  expect(steps.length).toBeGreaterThan(0);
  expect(steps.filter(({ sources }) => !sources.length)).toEqual([]);
  expect(plan.next).not.toBeNull();
});
