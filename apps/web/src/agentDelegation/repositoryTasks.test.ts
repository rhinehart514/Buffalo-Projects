import { describe, expect, it } from "vitest";

import { claimHandoff, finishHandoff, cancelHandoff } from "./repositoryTasks";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const caller = { kind: "key" as const, id: "owner", name: "Owner's API key" };

function setup() {
  const fixture = createFirestoreFixture();
  const path = "builders/owner/handoffs/task";
  fixture.seed(path, {
    id: "task",
    repo: "owner/repo",
    kind: "check",
    analysis: "smoke",
    title: "Check repo",
    brief: "Check the app",
    status: "queued",
    createdAt: "2026-11-05T12:00:00.000Z",
  });
  return { ...fixture, path };
}

describe("repository agent lifecycle", () => {
  it("stores returned checks and task completion in one transaction, then rejects a terminal result", async () => {
    const fixture = setup();
    await claimHandoff("owner", "task", "owner-agent", fixture.db);
    const checks = [
      {
        repo: "owner/repo",
        analysis: "smoke" as const,
        verdict: "OK",
        tone: "yes" as const,
        detail: "The checked journeys passed",
        source: "https://example.com",
        simulated: false,
        runAt: "2026-11-05T12:05:00.000Z",
        runBy: "owner-agent",
      },
    ];
    await finishHandoff(
      "owner",
      "task",
      { status: "done", summary: "Checked", checks },
      caller,
      fixture.db,
    );
    expect(fixture.values.get(fixture.path)?.["status"]).toBe("done");
    expect(
      fixture.values.get("builders/owner/projectChecks/owner~repo~smoke"),
    ).toEqual({
      ...checks[0],
      postedBy: { kind: "agent", id: "owner-agent", name: "owner-agent" },
    });
    await expect(
      finishHandoff(
        "owner",
        "task",
        { status: "failed", summary: "Late result" },
        caller,
        fixture.db,
      ),
    ).rejects.toThrow("Already done");
  });

  it("does not accept a result after owner cancellation or write checks for another repository", async () => {
    const fixture = setup();
    await cancelHandoff("owner", "task", fixture.db);
    await expect(
      claimHandoff("owner", "task", "agent", fixture.db),
    ).rejects.toThrow("Already cancelled");
    await expect(
      finishHandoff(
        "owner",
        "task",
        { status: "done", summary: "Late" },
        caller,
        fixture.db,
      ),
    ).rejects.toThrow("Already cancelled");
    expect([...fixture.values.keys()]).toEqual([fixture.path]);
  });

  it("posts under the caller when nobody claimed the handoff", async () => {
    const fixture = setup();
    await finishHandoff(
      "owner",
      "task",
      {
        status: "done",
        summary: "Checked",
        checks: [
          {
            repo: "owner/repo",
            analysis: "smoke",
            verdict: "OK",
            tone: "yes",
            detail: "",
            source: "",
            simulated: false,
            runAt: "2026-11-05T12:05:00.000Z",
            runBy: "someone else entirely",
          },
        ],
      },
      caller,
      fixture.db,
    );
    expect(
      fixture.values.get("builders/owner/projectChecks/owner~repo~smoke")?.[
        "postedBy"
      ],
    ).toEqual(caller);
  });
});
