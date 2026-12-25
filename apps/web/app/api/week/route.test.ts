// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { ActorGrant } from "@/projectRecord/core";
import * as store from "@/projectRecord/store";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";
import { NEWS_TOPICS } from "@/week/news";
import * as reader from "@/week/newsReader";
import * as service from "@/week/service";

import { GET } from "./route";

const NEWS = { news: [], cursor: "1.next", more: false, missed: false };

const grant = (scopes: ActorGrant["scopes"]): ActorGrant => ({
  actor: { kind: "agent", keyId: "k1", holderId: "ana", label: "Claude" },
  principalId: "ana",
  scopes,
  projectIds: null,
});

const asAgent = (query = "") =>
  GET(
    new Request(`https://buffaloprojects.com/api/week${query}`, {
      headers: { Authorization: "Bearer bpk_ana.secret" },
    }),
  );

beforeEach(() => {
  vi.restoreAllMocks();
  stubBuildRouteAccess();
  vi.stubEnv("BUFFALO_AGENT_ALERTS_ENABLED", "1");
  vi.spyOn(store, "verifyAgentKey").mockResolvedValue(grant(["read"]));
  vi.spyOn(service, "readWeek").mockResolvedValue({
    since: null,
    checkedAt: "2026-12-14T11:00:00.000Z",
    days: [],
    searches: [],
    savedChanges: [],
    applications: [],
    wants: [],
  });
});
afterEach(() => vi.unstubAllEnvs());

it("gives an agent a cursor, then only what is new for its own person", async () => {
  const news = vi.spyOn(reader, "readNews").mockResolvedValue(NEWS);
  expect(await (await asAgent()).json()).toMatchObject({
    searches: [],
    cursor: "1.next",
  });
  expect(await (await asAgent("?cursor=1.next")).json()).toEqual(NEWS);
  expect(news.mock.calls.map(([, , uid, query]) => [uid, query])).toEqual([
    ["ana", { topics: NEWS_TOPICS, cursor: null }],
    ["ana", { topics: NEWS_TOPICS, cursor: "1.next" }],
  ]);
});

it("while its gate is off, answers the week as before and says a cursor isn't open", async () => {
  vi.stubEnv("BUFFALO_AGENT_ALERTS_ENABLED", "");
  const news = vi.spyOn(reader, "readNews");
  expect(await (await asAgent()).json()).not.toHaveProperty("cursor");
  const refused = await asAgent("?cursor=1.next");
  expect(refused.status).toBe(404);
  expect(await refused.json()).toEqual({
    error: "What is new since a cursor isn't open yet",
  });
  expect(news).not.toHaveBeenCalled();
});

it("refuses a key that may not read before anything is read", async () => {
  vi.spyOn(store, "verifyAgentKey").mockResolvedValue(grant(["record"]));
  const news = vi.spyOn(reader, "readNews");
  expect((await asAgent("?cursor=1.next")).status).toBe(403);
  expect(news).not.toHaveBeenCalled();
});
