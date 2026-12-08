import type { AgentSkill } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { listAgentSkills, putAgentSkills, sourceId } from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-11-13T12:00:00.000Z");

function skill(name: string, extra: Partial<AgentSkill> = {}): AgentSkill {
  return {
    name,
    description: `Does ${name}.`,
    hash: "0123456789ab",
    posts: [],
    ...extra,
  };
}

describe("agent skill storage", () => {
  it("replaces one source's whole list and leaves the others", async () => {
    const { db } = createFirestoreFixture();
    await putAgentSkills("u1", "personal", [skill("seo"), skill("taste")], {
      db,
      now,
    });
    await putAgentSkills("u1", "repo:me/app", [skill("release")], { db, now });
    await putAgentSkills("u1", "personal", [skill("seo")], { db, now });
    const held = await listAgentSkills("u1", db);
    expect(
      held.map((part) => [part.source, part.skills.map((s) => s.name)]).sort(),
    ).toEqual([
      ["personal", ["seo"]],
      ["repo:me/app", ["release"]],
    ]);
  });

  it("drops a source when its list comes back empty, and keeps builders apart", async () => {
    const { db } = createFirestoreFixture();
    await putAgentSkills("u1", "personal", [skill("seo")], { db, now });
    await putAgentSkills("u2", "personal", [skill("other")], { db, now });
    await putAgentSkills("u1", "personal", [], { db, now });
    expect(await listAgentSkills("u1", db)).toEqual([]);
    expect(await listAgentSkills("u2", db)).toHaveLength(1);
  });

  it("names a source's document without slashes or colons", () => {
    expect(sourceId("repo:Me/App")).toBe("repo-me__app");
    expect(sourceId("personal")).toBe("personal");
  });
});
