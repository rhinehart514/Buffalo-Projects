import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { boundedRunner, createEventJudgment } from "./judgment";
import { fakeJevAnswers } from "@/test/fakeJevAnswers";

async function temporary(work: (path: string) => Promise<void>) {
  const directory = await mkdtemp(join(tmpdir(), "slack-judgment-"));
  try {
    await work(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
describe("private Slack Jev policy", () => {
  it("stays off unless processing, budget and exact public-source permissions are configured", async () =>
    temporary(async (directory) => {
      const path = join(directory, "config.json"),
        run = fakeJevAnswers();
      for (const change of [
        { enabled: false },
        { allowCriteriaProcessing: false },
        { dailyCalls: 0 },
        { allowedSourceIds: [] },
      ]) {
        await writeFile(
          path,
          JSON.stringify({
            enabled: true,
            allowCriteriaProcessing: true,
            dailyCalls: 2,
            allowedSourceIds: ["source-a"],
            keyFile: "",
            ...change,
          }),
        );
        expect(await createEventJudgment(path, directory, run)).toBeUndefined();
      }
      expect(run).not.toHaveBeenCalled();
    }));
  it("reserves a persisted daily call cap under concurrent requests and across restart", async () =>
    temporary(async (directory) => {
      const run = fakeJevAnswers(),
        bounded = boundedRunner(run, directory, 1);
      const request = { state: {}, questions: {} };
      const outcomes = await Promise.allSettled([
        bounded(request),
        bounded(request),
      ]);
      expect(
        outcomes.filter((value) => value.status === "fulfilled"),
      ).toHaveLength(1);
      expect(run).toHaveBeenCalledTimes(1);
      await expect(boundedRunner(run, directory, 1)(request)).rejects.toThrow(
        "cap reached",
      );
    }));
  it("excludes unapproved source records before any model call", async () =>
    temporary(async (directory) => {
      const path = join(directory, "config.json");
      await writeFile(
        path,
        JSON.stringify({
          enabled: true,
          allowCriteriaProcessing: true,
          dailyCalls: 2,
          allowedSourceIds: ["source-a"],
          keyFile: "",
        }),
      );
      const run = fakeJevAnswers((request) =>
        "goal" in request.questions ? { layer_event: 0.99 } : { result_0: 4 },
      );
      const judge = (await createEventJudgment(path, directory, run))?.judge;
      await judge?.({ topic: "tech", from: "2026-11-09", to: "2026-11-15" }, [
        {
          title: "Allowed event",
          date: "2026-11-10",
          url: "https://example.org/a",
          sourceId: "source-a",
        },
        {
          title: "Unapproved content",
          date: "2026-11-10",
          url: "https://example.org/b",
          sourceId: "source-b",
        },
      ]);
      expect(JSON.stringify(run.mock.calls)).not.toContain(
        "Unapproved content",
      );
      expect(run).toHaveBeenCalledTimes(2);
    }));
});

it("does not transmit a reference whose public source is not allowed", async () =>
  temporary(async (directory) => {
    const path = join(directory, "config.json");
    await writeFile(
      path,
      JSON.stringify({
        enabled: true,
        allowCriteriaProcessing: true,
        dailyCalls: 2,
        allowedSourceIds: ["source-a"],
        keyFile: "",
      }),
    );
    const run = fakeJevAnswers();
    const judge = (await createEventJudgment(path, directory, run))?.judge;
    const result = await judge?.(
      {
        topic: "networking",
        from: "2026-11-09",
        to: "2026-11-15",
        reference: {
          id: "d62ddcdb-0faa-4da8-88ce-5a66c6ad9dee",
          sourceId: "wny-pulse",
          title: "Public reference",
          organizer: null,
          description: null,
          tags: [],
        },
      },
      [
        {
          sourceId: "source-a",
          url: "https://example.org/a",
          title: "Allowed candidate",
          date: "2026-11-10",
        },
      ],
    );
    expect(result).toBeNull();
    expect(run).not.toHaveBeenCalled();
  }));

it("passes the addressed message to relevance judging only with explicit permission", async () =>
  temporary(async (directory) => {
    const path = join(directory, "config.json");
    const base = {
      enabled: true,
      allowCriteriaProcessing: true,
      dailyCalls: 4,
      allowedSourceIds: ["source-a"],
      keyFile: "",
    };
    const candidates = [
      {
        title: "Founder coffee",
        date: "2026-11-10",
        url: "https://example.org/a",
        sourceId: "source-a",
      },
    ];
    const criteria = {
      topic: "networking" as const,
      from: "2026-11-09",
      to: "2026-11-15",
    };
    await writeFile(path, JSON.stringify(base));
    const quiet = fakeJevAnswers(() => ({ result_0: 4 }));
    await (
      await createEventJudgment(path, directory, quiet)
    )?.judge(criteria, candidates, "similar to open coffee club");
    expect(JSON.stringify(quiet.mock.calls[0])).not.toContain(
      "open coffee club",
    );
    await writeFile(path, JSON.stringify({ ...base, allowRequestText: true }));
    const run = fakeJevAnswers(() => ({ result_0: 4 }));
    const order = await (
      await createEventJudgment(path, directory, run)
    )?.judge(criteria, candidates, "similar to open coffee club");
    expect(order).toEqual(["https://example.org/a:2026-11-10"]);
    expect(JSON.stringify(run.mock.calls[0])).toContain("open coffee club");
  }));
