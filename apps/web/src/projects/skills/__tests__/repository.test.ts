import { describe, expect, it } from "vitest";

import { createSkillRepository, ledgerFor } from "../repository";
import { createSkillsService } from "../service";

import { entry } from "./fixtures";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const UID = "maker";
const ACCOUNT = `builders/${UID}`;
const LEDGER = `${ACCOUNT}/skillLedger/current`;
const NOW = "2026-10-09T20:00:00Z";
const emptyLedger = () =>
  ledgerFor(
    {
      suggested: [],
      shown: [],
      dismissed: [],
      unsupported: [],
      entriesRead: 0,
      projectsRead: 0,
    },
    NOW,
  );

describe("skill ledger account lifecycle", () => {
  it.each([{}, { status: "active" }, { status: "completed" }])(
    "keeps legacy and enabled accounts writable: %j",
    async (account) => {
      const fixture = createFirestoreFixture();
      fixture.seed(ACCOUNT, account);
      const repository = createSkillRepository(fixture.db);
      const next = emptyLedger();

      expect(await repository.writeLedger(UID, next)).toBe(true);
      expect(await repository.readLedger(UID)).toEqual(next);
      expect(
        await repository.writeLedger(UID, {
          ...next,
          refreshedAt: "2026-10-09T21:00:00Z",
        }),
      ).toBe(false);
      expect(fixture.updated).toHaveLength(1);
    },
  );

  it.each([
    { status: "deleting" },
    { status: "deleted" },
    { status: "disabled" },
    { status: "suspended" },
    { status: "DELETING" },
    { status: "active", disabled: true },
  ])(
    "skips revoked accounts without changing their ledger: %j",
    async (account) => {
      const fixture = createFirestoreFixture();
      fixture.seed(ACCOUNT, account);
      const existing = emptyLedger();
      fixture.seed(LEDGER, existing);
      const repository = createSkillRepository(fixture.db);

      expect(
        await repository.writeLedger(UID, {
          ...existing,
          fingerprint: "new-content",
        }),
      ).toBe(false);
      expect(await repository.readLedger(UID)).toEqual(existing);
      expect(fixture.updated).toEqual([]);
    },
  );

  it("does not create an orphan ledger for a missing account", async () => {
    const fixture = createFirestoreFixture();
    const repository = createSkillRepository(fixture.db);

    expect(await repository.writeLedger(UID, emptyLedger())).toBe(false);
    expect(fixture.values.has(LEDGER)).toBe(false);
    expect(fixture.updated).toEqual([]);
  });

  it.each(["deletion-started", "deletion-complete"])(
    "drops an in-flight refresh after %s, even with evidence already captured",
    async (phase) => {
      const fixture = createFirestoreFixture();
      fixture.seed(ACCOUNT, { status: "active" });
      let releaseEvidence!: () => void;
      const evidenceReady = new Promise<void>((resolve) => {
        releaseEvidence = resolve;
      });
      const capturedEntries = [entry({ title: "Soldered the sensor board" })];
      const service = createSkillsService({
        database: fixture.db,
        readEntries: async () => {
          await evidenceReady;
          return capturedEntries;
        },
        readProjects: async () => [],
        readVouches: async () => [],
        now: () => new Date(NOW),
      });

      const refresh = service.refreshBuilderSkills(UID);
      if (phase === "deletion-started") {
        fixture.seed(ACCOUNT, { status: "deleting" });
      } else {
        fixture.values.delete(ACCOUNT);
      }
      releaseEvidence();
      const result = await refresh;

      expect(result.view.suggested.map((skill) => skill.skill)).toContain(
        "soldering",
      );
      expect(result.ledgerChanged).toBe(false);
      expect(fixture.values.has(LEDGER)).toBe(false);
      expect(fixture.updated).toEqual([]);
    },
  );
});
