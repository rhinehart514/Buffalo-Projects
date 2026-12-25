import { describe, expect, it, vi } from "vitest";

import {
  draftRole,
  readRoles,
  syncRoles,
  type AgentRolesHandlers,
} from "./handler";

import { OrganizationTeamError } from "@/organizations/managementErrors";
import type { ActorGrant } from "@/projectRecord/core";
import { personGrant } from "@/projectRecord/store";

type Scopes = Exclude<ActorGrant["scopes"], "person">;

const key = (
  scopes: Scopes,
  projectIds: ActorGrant["projectIds"] = null,
): ActorGrant => ({ ...personGrant("olive"), scopes, projectIds });

const post = () =>
  new Request("https://buffaloprojects.com/api/agents/roles", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "Cook" }),
  });

function setup(refused?: OrganizationTeamError) {
  const calls: string[] = [];
  const handlers: AgentRolesHandlers = {
    sync: null,
    person: (uid) =>
      Promise.resolve({
        uid,
        email: "olive@diner.example",
        emailVerified: true,
        isAdmin: false,
      }),
    read: ({ uid }) => {
      calls.push(`read ${uid}`);
      return Promise.resolve([]);
    },
    draft: ({ uid }, { title }) => {
      calls.push(`draft ${uid} ${title}`);
      return refused
        ? Promise.reject(refused)
        : Promise.resolve({ drafted: false, missing: [], next: "" });
    },
  };
  return { calls, handlers };
}

describe("/api/agents/roles", () => {
  it("reads and drafts as the key's own person", async () => {
    const { calls, handlers } = setup();
    const grant = key(["read", "team"]);
    expect((await readRoles(grant, handlers)).status).toBe(200);
    expect((await draftRole(post(), grant, handlers)).status).toBe(200);
    expect(calls).toEqual(["read olive", "draft olive Cook"]);
  });

  it("refuses a key without read, one limited to some projects, and a draft without team", async () => {
    const { calls, handlers } = setup();
    for (const grant of [key(["team"]), key(["read", "team"], ["p1"])]) {
      expect((await readRoles(grant, handlers)).status).toBe(403);
      expect((await draftRole(post(), grant, handlers)).status).toBe(403);
    }
    expect((await draftRole(post(), key(["read"]), handlers)).status).toBe(403);
    expect(calls).toEqual([]);
  });

  it("answers with the page's own refusal", async () => {
    const { handlers } = setup(
      new OrganizationTeamError("Organization unavailable.", 404),
    );
    const response = await draftRole(post(), key(["read", "team"]), handlers);
    expect(response.status).toBe(404);
  });
});

const agent: ActorGrant = {
  ...key(["read", "record"]),
  actor: { kind: "agent", keyId: "k1", holderId: "olive", label: "Claude" },
};
const put = () =>
  new Request("https://buffaloprojects.com/api/agents/roles", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idempotencyKey: "a", openings: [] }),
  });

describe("PUT /api/agents/roles", () => {
  it("takes an agent's key and nothing else", async () => {
    const sync = vi.fn().mockResolvedValue({ applied: true });
    for (const grant of [
      personGrant("olive"),
      { ...agent, projectIds: ["p1"] },
      { ...agent, scopes: ["record"] as const },
    ]) {
      expect((await syncRoles(put(), grant, { sync })).status).toBe(403);
    }
    expect(sync).not.toHaveBeenCalled();
    expect((await syncRoles(put(), agent, { sync })).status).toBe(200);
    expect(sync).toHaveBeenCalledWith(
      { keyId: "k1", holderId: "olive" },
      { idempotencyKey: "a", openings: [] },
    );
  });

  it("isn't there while closed", async () => {
    expect((await syncRoles(put(), agent, { sync: null })).status).toBe(404);
  });
});
