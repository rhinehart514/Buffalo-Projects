// @vitest-environment node
import { accountKeptSchema } from "@buffalo/schema";
import { afterAll, beforeEach, expect, it, vi } from "vitest";

import * as preview from "@/account/deletionPreview";
import type { ActorGrant } from "@/projectRecord/core";
import * as store from "@/projectRecord/store";
import { adminAuth } from "@/services/firebaseAdmin";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

import { GET } from "./route";

const kept = accountKeptSchema.parse(
  Object.fromEntries(
    accountKeptSchema.keyof().options.map((key, at) => [key, at]),
  ),
);

function grantOf(projectIds: readonly string[] | null): ActorGrant {
  return {
    actor: { kind: "agent", keyId: "k1", holderId: "ana", label: "Claude" },
    principalId: "ana",
    scopes: ["read"],
    projectIds: projectIds ? [...projectIds] : null,
  };
}

const asAgent = () =>
  GET(
    new Request("https://buffaloprojects.com/api/projects/kept", {
      headers: { Authorization: "Bearer bpk_ana.secret" },
    }),
  );

beforeEach(() => {
  vi.restoreAllMocks();
  stubBuildRouteAccess();
  Object.defineProperty(adminAuth, "getUser", {
    configurable: true,
    value: async () => ({ email: "ana@example.org" }),
  });
});

afterAll(() => {
  Reflect.deleteProperty(adminAuth, "getUser");
});

it("counts what is kept about the key's own person, by account and address", async () => {
  vi.spyOn(store, "verifyAgentKey").mockResolvedValue(grantOf(null));
  const counts = vi
    .spyOn(preview, "accountDeletionPreview")
    .mockResolvedValue(kept);
  const response = await asAgent();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(kept);
  expect(counts.mock.calls[0]?.slice(1)).toEqual(["ana", "ana@example.org"]);
});

it("refuses a key limited to some projects before anything is read", async () => {
  vi.spyOn(store, "verifyAgentKey").mockResolvedValue(grantOf(["p1"]));
  const counts = vi.spyOn(preview, "accountDeletionPreview");
  expect((await asAgent()).status).toBe(403);
  expect(counts).not.toHaveBeenCalled();
});
