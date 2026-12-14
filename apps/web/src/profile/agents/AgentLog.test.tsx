import { act, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { AgentLog, stripWith } from "./AgentLog";
import type { AgentsApi } from "./agentsApi";

import type { AgentCall, AgentCallsView } from "@/projectRecord/agentsContract";

const HOUR = 3_600_000;
const NOW = Date.parse("2026-12-14T15:20:00.000Z");
const at = (ms: number) => new Date(ms).toISOString();

afterEach(() => {
  vi.useRealTimers();
});

function call(id: string, words: string, ms: number, ok = true): AgentCall {
  return {
    id,
    agentId: "k1",
    agentName: "Claude",
    tool: "buffalo.project",
    did: "read",
    words,
    projectId: "p1",
    projectName: "zod",
    ok,
    at: at(ms),
  };
}

function view(calls: AgentCall[], hours: number[] | null): AgentCallsView {
  return {
    calls,
    hours,
    hoursCapped: false,
    hourAt: at(Math.floor(NOW / HOUR) * HOUR),
    at: at(NOW),
  };
}

function api(next: AgentCallsView): AgentsApi {
  return {
    read: vi.fn(),
    mint: vi.fn(),
    change: vi.fn(),
    revoke: vi.fn(),
    help: vi.fn(),
    readCalls: vi.fn(async () => next),
  };
}

it("says no agent has used the records yet, with no made-up rows", () => {
  render(
    <AgentLog
      api={api(view([], []))}
      initial={view(
        [],
        Array.from({ length: 24 }, () => 0),
      )}
    />,
  );
  expect(screen.getByText("No agent has used your records yet")).toBeVisible();
  expect(
    screen.queryByRole("list", { name: "Calls, newest first" }),
  ).toBeNull();
  expect(
    screen.getByRole("img", {
      name: "Calls to your records each hour for the last 24 hours: 0 in all.",
    }),
  ).toBeVisible();
});

it("puts a call that arrives while the page is open on top", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  vi.setSystemTime(NOW);
  const older = call("c1", "Read your projects", NOW - 2 * HOUR);
  const arriving = call("c2", "Read zod’s record", NOW + 1000, false);
  const hours = Array.from({ length: 24 }, () => 0);
  hours[21] = 1;
  const fake = api(view([arriving], null));
  render(<AgentLog api={fake} initial={view([older], hours)} />);

  const list = screen.getByRole("list", { name: "Calls, newest first" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(1);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  expect(fake.readCalls).toHaveBeenCalledWith(older.at);
  const rows = within(list).getAllByRole("listitem");
  expect(rows.map((row) => row.textContent)).toEqual([
    expect.stringContaining("Read zod’s record"),
    expect.stringContaining("Read your projects"),
  ]);
  // Still sliding in: present, mid-fade.
  expect(within(rows[0]!).getByText("Didn’t go through")).toBeInTheDocument();
  expect(screen.getByText("2 calls in 24 hours")).toBeVisible();
  // It called a second ago: connected now.
  expect(screen.getByRole("list", { name: "Connected now" })).toHaveTextContent(
    "Claude · connected now · Read zod’s record",
  );
});

it("moves the strip on with the clock and counts new calls in their hour", () => {
  const hourAt = Math.floor(NOW / HOUR) * HOUR;
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const next = stripWith(
    { hourAt, hours, capped: false },
    [call("c3", "x", hourAt + HOUR + 60_000)],
    hourAt + HOUR + 120_000,
  );
  expect(next.hourAt).toBe(hourAt + HOUR);
  expect(next.hours).toHaveLength(24);
  expect(next.hours[0]).toBe(1);
  expect(next.hours.at(-2)).toBe(23);
  expect(next.hours.at(-1)).toBe(1);
});
