import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import type { EntryForSkills } from "../extract";
import type { SkillDecision } from "../model";
import {
  SkillCommandError,
  type SkillLedger,
  type SkillRepository,
} from "../repository";
import { createSkillsService } from "../service";

import { entry } from "./fixtures";

function memoryRepository() {
  const decisions = new Map<string, SkillDecision>();
  const ledgers: SkillLedger[] = [];
  const repository: SkillRepository = {
    readDecisions: async () => [...decisions.values()],
    updateDecision: async (_uid, skill, change) => {
      const next = change(decisions.get(skill) ?? null);
      decisions.set(skill, next);
      return next;
    },
    writeLedger: async (_uid, next) => {
      if (ledgers.at(-1)?.fingerprint === next.fingerprint) {
        return false;
      }
      ledgers.push(next);
      return true;
    },
    readLedger: async () => ledgers.at(-1) ?? null,
  };
  return { repository, decisions, ledgers };
}

function setup(initial: EntryForSkills[]) {
  let entries = initial;
  const memory = memoryRepository();
  const service = createSkillsService(
    {
      // SAFETY: the in-memory repository below replaces every database use.
      database: {} as Firestore,
      readEntries: async () => entries,
      readProjects: async () => [],
      readVouches: async () => [],
      now: () => new Date("2026-10-07T12:00:00Z"),
    },
    memory.repository,
  );
  return {
    service,
    ...memory,
    setEntries: (next: EntryForSkills[]) => {
      entries = next;
    },
  };
}

const solder = entry({
  id: "solder",
  title: "Soldered the sensor board",
  visibility: "public",
});
const excel = entry({ id: "excel", title: "Exported readings to Excel" });

describe("skills service", () => {
  it("confirms, shares, and takes back a skill", async () => {
    const { service } = setup([solder, excel]);
    let view = await service.applySkillCommand("me", {
      action: "confirm",
      skill: "soldering",
    });
    expect(view.shown.map((skill) => skill.skill)).toEqual(["soldering"]);

    view = await service.applySkillCommand("me", {
      action: "set-audiences",
      skill: "soldering",
      audiences: [{ kind: "profile" }, { kind: "profile" }],
    });
    expect(view.shown[0]?.audiences).toEqual([{ kind: "profile" }]);

    view = await service.applySkillCommand("me", {
      action: "unconfirm",
      skill: "soldering",
    });
    expect(view.shown).toEqual([]);
    expect(view.suggested.map((skill) => skill.skill)).toContain("soldering");
  });

  it("dismisses one entry's suggestion and undoes it", async () => {
    const { service } = setup([solder, excel]);
    let view = await service.applySkillCommand("me", {
      action: "dismiss",
      skill: "excel",
      entryId: "excel",
    });
    expect(view.suggested.map((skill) => skill.skill)).toEqual(["soldering"]);
    expect(view.dismissed).toHaveLength(1);
    view = await service.applySkillCommand("me", {
      action: "undismiss",
      skill: "excel",
      entryId: "excel",
    });
    expect(view.suggested.map((skill) => skill.skill).sort()).toEqual([
      "excel",
      "soldering",
    ]);
  });

  it("refuses claims work can't support", async () => {
    const { service } = setup([solder]);
    await expect(
      service.applySkillCommand("me", { action: "confirm", skill: "cdl" }),
    ).rejects.toMatchObject({ status: 422 });
    await expect(
      service.applySkillCommand("me", { action: "confirm", skill: "python" }),
    ).rejects.toBeInstanceOf(SkillCommandError);
    await expect(
      service.applySkillCommand("me", {
        action: "dismiss",
        skill: "soldering",
        entryId: "other",
      }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      service.applySkillCommand("me", {
        action: "set-audiences",
        skill: "soldering",
        audiences: [],
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("re-reads evidence: a private or deleted entry stops showing to others", async () => {
    const { service, setEntries } = setup([solder]);
    await service.applySkillCommand("me", {
      action: "confirm",
      skill: "soldering",
    });
    await service.applySkillCommand("me", {
      action: "set-audiences",
      skill: "soldering",
      audiences: [{ kind: "profile" }],
    });
    const reader = {
      kind: "public",
      visibleProjectIds: new Set<string>(),
    } as const;
    expect(await service.readShownSkills("me", reader)).toHaveLength(1);

    setEntries([{ ...solder, visibility: "private" }]);
    expect(await service.readShownSkills("me", reader)).toEqual([]);

    setEntries([]);
    const own = await service.readOwnSkills("me");
    expect(own.shown).toEqual([]);
    expect(own.unsupported.map((skill) => skill.skill)).toEqual(["soldering"]);
  });

  it("writes the ledger only when Shown skills change", async () => {
    const { service, ledgers } = setup([solder]);
    await service.readOwnSkills("me");
    await service.readOwnSkills("me");
    expect(ledgers).toHaveLength(1);
    await service.applySkillCommand("me", {
      action: "confirm",
      skill: "soldering",
    });
    expect(ledgers).toHaveLength(2);
    expect(ledgers.at(-1)).toMatchObject({
      shownSkills: ["soldering"],
      shown: [
        { skill: "soldering", entryIds: ["solder"], hasPublicEvidence: true },
      ],
    });
  });
});
