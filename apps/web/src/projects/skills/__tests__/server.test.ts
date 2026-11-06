import { describe, expect, it, vi } from "vitest";

import {
  createSkillsService,
  refreshBuilderSkillsAfterWorkChange,
  scheduleSkillRefresh,
} from "../server";

import { createFirestoreFixture } from "@/test/firestoreFixture";

import { entry } from "./fixtures";

describe("skill ledger refresh after a WorkEntry change", () => {
  it("never fails the write that triggered it", async () => {
    const service = {
      refreshBuilderSkills: vi.fn(async () => {
        throw new Error("ledger unavailable");
      }),
    };
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    await expect(
      refreshBuilderSkillsAfterWorkChange("builder-1", service),
    ).resolves.toBeUndefined();
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("refreshes the persisted ledger outside a request scope after evidence becomes private", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/owner", { status: "active" });
    fixture.seed("builders/other", { status: "active" });
    let evidence = entry({
      id: "solder",
      title: "Soldered a board",
      visibility: "public",
    });
    const service = createSkillsService({
      database: fixture.db,
      readEntries: async () => [evidence],
      readProjects: async () => [],
      readVouches: async () => [],
      now: () => new Date("2026-11-05T12:00:00Z"),
    });
    await service.applySkillCommand("owner", {
      action: "confirm",
      skill: "soldering",
    });
    const path = "builders/owner/skillLedger/current";
    expect(fixture.values.get(path)?.shown).toMatchObject([
      { skill: "soldering", hasPublicEvidence: true },
    ]);

    evidence = { ...evidence, visibility: "private" };
    scheduleSkillRefresh("owner", service);

    await vi.waitFor(() =>
      expect(fixture.values.get(path)?.shown).toMatchObject([
        { skill: "soldering", hasPublicEvidence: false },
      ]),
    );
    expect(fixture.values.has("builders/other/skillLedger/current")).toBe(
      false,
    );
  });
});
