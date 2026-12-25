import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { type AgentsApi, helpFromReadings } from "./agents/agentsApi";
import {
  readingsKey,
  warmOwnerPage,
  warmOwnerReads,
  type WarmReads,
} from "./ownerData";
import { forgetOwnerReads, readOwnerMany } from "@/stores/ownerReads";

import { agentHelp } from "@/projectRecord/agentHelp";

const IDS = ["one", "two"];
const NOW = "2026-12-24T12:00:00.000Z";
const page = (path: string) => new URL(path, "https://example.test");

/** The server, counting: each project's readings asked for, and every other read. */
function counted() {
  const readings: string[] = [];
  const asked = { projects: 0, sources: 0, agents: 0 };
  const read = (uid: string, ids: readonly string[]) =>
    readOwnerMany(
      uid,
      ids.map((id) => readingsKey(id)),
      async (keys) => {
        readings.push(...keys);
        const help = { agentHelp: agentHelp([], new Date(NOW)) };
        return Object.fromEntries(keys.map((key) => [key, help]));
      },
    );
  const never = () => Promise.reject(new Error("Not a read."));
  const agents: AgentsApi = {
    read: async () => {
      asked.agents += 1;
      return {
        agents: [],
        recent: [],
        projects: IDS.map((id) => ({ id, name: id })),
        weeksEndAt: NOW,
      };
    },
    help: (ids) => helpFromReadings("ada", ids, read, readingsKey),
    mint: never,
    change: never,
    revoke: never,
    readCalls: never,
  };
  const reads: WarmReads = {
    projects: async () => {
      asked.projects += 1;
      return {
        projects: IDS.map((id) => ({ project: { id, status: "active" } })),
      };
    },
    readings: read,
    sources: async () => {
      asked.sources += 1;
      return {};
    },
    agents,
  };
  return { reads, asked, readings };
}

beforeEach(() => {
  forgetOwnerReads();
});

afterEach(() => {
  vi.useRealTimers();
});

it("reads each project's readings once for Projects and Agents together", async () => {
  const { reads, asked, readings } = counted();
  await warmOwnerReads("ada", reads);
  expect(asked).toEqual({ projects: 1, sources: 1, agents: 1 });
  expect(readings.sort()).toEqual(IDS.map((id) => readingsKey(id)));
});

it("reads only what the page pointed at shows", async () => {
  const { reads, asked, readings } = counted();
  await warmOwnerPage("ada", page("/saved"), reads);
  expect(asked).toEqual({ projects: 0, sources: 0, agents: 0 });

  await warmOwnerPage("ada", page("/projects"), reads);
  expect(asked).toEqual({ projects: 1, sources: 0, agents: 0 });
  expect(readings).toHaveLength(IDS.length);

  await warmOwnerPage("ada", page("/projects?view=sources"), reads);
  expect(asked).toEqual({ projects: 1, sources: 1, agents: 0 });
});

it("asks nothing again for what is held, however long and often a link is pointed at", async () => {
  vi.useFakeTimers();
  const { reads, asked, readings } = counted();
  for (let i = 0; i < 3; i += 1) {
    await warmOwnerPage("ada", page("/agents"), reads);
    // Longer than an entry stays fresh.
    vi.advanceTimersByTime(10_000);
  }
  expect(asked.agents).toBe(1);
  expect(readings).toHaveLength(IDS.length);
});

it("says agent help failed when the readings did, rather than none", async () => {
  const failing = (uid: string, ids: readonly string[]) =>
    readOwnerMany(
      uid,
      ids.map((id) => readingsKey(id)),
      () => Promise.reject(new Error("No.")),
    );
  expect(await helpFromReadings("ada", IDS, failing, readingsKey)).toBeNull();
});

it("tries again after a read ahead that failed, as on a dropped connection", async () => {
  const { reads, asked, readings } = counted();
  const offline = () => Promise.reject(new Error("Offline."));
  await warmOwnerPage("ada", page("/projects"), {
    ...reads,
    projects: offline,
  });
  expect(readings).toEqual([]);

  await warmOwnerPage("ada", page("/projects"), reads);
  expect(asked.projects).toBe(1);
  expect(readings).toHaveLength(IDS.length);
});
