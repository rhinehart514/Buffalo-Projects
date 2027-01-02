// @vitest-environment node
import {
  handoffCreateSchema,
  handoffSchema,
  recordProjectSchema,
  type RecordChange,
} from "@buffalo/schema";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { z } from "zod";

import { readTeamCatchUp, type TeamCatchUp } from "./catchUp";

import * as builders from "@/builders/service";
import { RecordRuleBroken, type ActorGrant } from "@/projectRecord/core";
import {
  answerHandoff,
  createHandoff,
  listProjectHandoffs,
  updateHandoff,
} from "@/projectRecord/handoffStore";
import { loadProject, personGrant, readChanges } from "@/projectRecord/store";
import { teamLinks } from "@/projectRecord/teamLinksStore";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const { getBuilders } = builders;

const at = (minutes: number) => new Date(Date.UTC(2026, 11, 14, 12, minutes));
const NOW = at(600);
const SINCE = `${at(5).toISOString()}~0`;

let fixture: ReturnType<typeof createFirestoreFixture>;

function project(
  id: string,
  members: Record<string, "owner" | "contributor" | "viewer">,
  linked: number,
) {
  fixture.seed(
    `projectRecords/${id}`,
    recordProjectSchema.parse({
      id,
      name: `Project ${id}`,
      status: "active",
      visibility: "private",
      members,
      memberIds: Object.keys(members),
      createdAt: at(0).toISOString(),
      createdBy: { kind: "person", id: "ana" },
      updatedAt: at(0).toISOString(),
      revision: 1,
    }),
  );
  fixture.seed(`recordTeamLinks/${id}`, {
    projectId: id,
    teamId: "t1",
    linkedAt: at(linked).toISOString(),
    granted: [],
  });
}

function key(id: string, holderId: string, label: string): ActorGrant {
  fixture.seed(`recordAgentKeys/${id}`, {
    id,
    holderId,
    label,
    scopes: ["read", "record", "team"],
    projectIds: null,
    secretHash: "0".repeat(64),
    createdAt: at(0).toISOString(),
    lastUsedAt: null,
    revokedAt: null,
  });
  return {
    actor: { kind: "agent", keyId: id, holderId, label },
    principalId: holderId,
    scopes: ["read", "record", "team"],
    projectIds: null,
  };
}

let handed = 0;
async function hand(
  from: ActorGrant,
  projectId: string,
  to: z.input<typeof handoffCreateSchema>["to"],
  minute: number,
) {
  handed += 1;
  const made = await createHandoff(
    fixture.db,
    from,
    projectId,
    handoffCreateSchema.parse({
      clientId: `c${handed}`,
      ask: `Ask ${handed}`,
      detail: "Private detail",
      to,
    }),
    at(minute),
  );
  return made.id;
}

/** Someone is taken off a project directly, so its handoffs still name them. */
function drop(projectId: string, uid: string) {
  const path = `projectRecords/${projectId}`;
  const stored = recordProjectSchema.parse(fixture.values.get(path));
  const { [uid]: _gone, ...members } = stored.members;
  fixture.seed(path, {
    ...stored,
    members,
    memberIds: Object.keys(members),
  });
}

function change(projectId: string, n: number, minute: number) {
  const id = `${projectId.length}${String(n).padStart(31, "0")}`;
  const when = at(minute).toISOString();
  fixture.seed(`projectRecords/${projectId}/recordEvents/${id}`, {
    id,
    projectId,
    kind: "note",
    title: `Note ${n}`,
    body: null,
    at: when,
    recordedAt: when,
    actor: { kind: "person", id: "ana" },
    holderId: "ana",
    sourceId: null,
    url: null,
    data: null,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
  });
}

/**
 * What readTeamCatchUp answered when it listed every project's
 * handoffs in full: the answer it still has to give.
 */
async function catchUpByListing(
  grant: ActorGrant,
  since: string | undefined,
): Promise<TeamCatchUp> {
  const { db } = fixture;
  const reach = grant.scopes === "person" ? null : grant.projectIds;
  const names = new Map<string, string>();
  const open: TeamCatchUp["open"][number][] = [];
  const changes: (RecordChange & { projectId: string; projectName: string })[] =
    [];
  let cursor = null as string | null;
  let more = false;
  for (const { projectId } of await teamLinks(db, "t1")) {
    if (reach && !reach.includes(projectId)) {
      continue;
    }
    try {
      const { name: projectName } = await loadProject(db, projectId);
      const listed = await listProjectHandoffs(db, grant, projectId, {
        openOnly: true,
      });
      const read = await readChanges(db, grant, projectId, {
        since,
        limit: 25,
        now: NOW,
      });
      for (const target of listed.canHandTo) {
        if (target.to.kind === "person") {
          names.set(target.to.id, target.name);
        }
      }
      const called = (party: (typeof listed.handoffs)[number]["from"]) =>
        party.kind === "outside"
          ? `${party.name} (outside the team)`
          : party.kind === "agent"
            ? party.label
            : (names.get(party.id) ?? "Someone");
      for (const handoff of listed.handoffs) {
        open.push({
          projectId,
          projectName: handoff.projectName,
          id: handoff.id,
          ask: handoff.ask,
          state: handoff.state,
          stateWords: handoff.stateWords,
          from: called(handoff.from),
          to: called(handoff.to),
          turn: handoff.turn,
          next: handoff.next,
          link: handoff.link,
          updatedAt: handoff.updatedAt,
        });
      }
      changes.push(
        ...read.changes.map((c) => ({ ...c, projectId, projectName })),
      );
      if (read.more && read.cursor) {
        more = true;
        cursor = cursor && cursor < read.cursor ? cursor : read.cursor;
      } else if (!more && read.cursor) {
        cursor = cursor && cursor > read.cursor ? cursor : read.cursor;
      }
    } catch (error) {
      if (!(error instanceof RecordRuleBroken)) {
        throw error;
      }
    }
  }
  changes.sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  open.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  return {
    open,
    changes: since ? changes.slice(0, 100) : null,
    cursor: cursor ?? `${at(599).toISOString()}~0`,
    more: more || changes.length > 100,
  };
}

const ana = personGrant("ana");
const bo = personGrant("bo");
const cy = personGrant("cy");

beforeEach(() => {
  handed = 0;
  fixture = createFirestoreFixture();
  vi.spyOn(builders, "getBuilders").mockImplementation((uids) =>
    getBuilders(uids, fixture.db),
  );
  fixture.seed("teams/t1", {
    name: "Studio",
    createdAt: at(0).toISOString(),
    organizationId: null,
  });
  for (const uid of ["ana", "bo", "cy", "di"]) {
    fixture.seed(`teamMembers/t1_${uid}`, {
      teamId: "t1",
      uid,
      role: uid === "ana" ? "owner" : "member",
      joinedAt: at(0).toISOString(),
    });
    fixture.seed(`builders/${uid}`, {
      name: `Name of ${uid}`,
      handle: `${uid}-lane`,
    });
    fixture.seed(`handleIndex/${uid}-lane`, { uid });
  }
});

afterEach(() => vi.restoreAllMocks());

describe("a team's catch-up", () => {
  it("answers field for field what listing every project's handoffs answered", async () => {
    const koda = key("koda01", "bo", "Koda");
    const team = {
      ana: "owner",
      bo: "contributor",
      cy: "contributor",
    } as const;
    // Cy leaves p1 and views p3; Di is on p4 only, and so named only after it.
    project("p1", { ...team, di: "contributor" }, 1);
    project("p2", { ana: "owner", bo: "contributor" }, 2);
    project("p3", team, 3);
    project("p4", { ...team, di: "owner" }, 4);
    project("p5", { ...team, di: "contributor" }, 5);
    project("p6", team, 6);
    const person = (id: string) => ({ kind: "person" as const, id });

    await hand(ana, "p1", person("bo"), 10);
    await hand(cy, "p1", person("ana"), 11);
    await hand(ana, "p1", person("di"), 12);
    await hand(koda, "p1", { kind: "agent", keyId: "koda01" }, 13).catch(
      () => null,
    );
    await hand(ana, "p1", { kind: "agent", keyId: "koda01" }, 14);
    // Two moved in the same moment keep their order.
    await hand(bo, "p1", person("ana"), 20);
    await hand(ana, "p1", person("bo"), 20);

    const done = await hand(ana, "p2", person("bo"), 15);
    await updateHandoff(
      fixture.db,
      bo,
      "p2",
      done,
      { state: "completed", message: "Did it" },
      at(16),
    );
    const refused = await hand(ana, "p2", person("bo"), 15);
    await updateHandoff(
      fixture.db,
      bo,
      "p2",
      refused,
      { state: "failed", message: "Not mine" },
      at(17),
    );
    const canceled = await hand(ana, "p2", person("bo"), 15);
    await updateHandoff(
      fixture.db,
      ana,
      "p2",
      canceled,
      { state: "canceled" },
      at(18),
    );
    // One waits on an approval; another's was declined and is open again.
    for (const answered of [false, true]) {
      const asks = await hand(bo, "p2", { kind: "agent", keyId: "koda01" }, 19);
      await updateHandoff(
        fixture.db,
        koda,
        "p2",
        asks,
        { state: "input-required", consent: { ask: "Send the draft" } },
        at(21),
      );
      if (answered) {
        await answerHandoff(
          fixture.db,
          bo,
          asks,
          { approve: false, note: "Not yet" },
          at(22),
        );
      }
    }

    // Outside asks: to a stranger's private link, to a handle with no
    // account, and to Di and Cy by handle, who read p3 and p5 as outsiders do.
    await hand(ana, "p3", { kind: "link", name: "The printer" }, 23);
    await hand(ana, "p3", { kind: "handle", handle: "nobody-here" }, 24);
    await hand(koda, "p3", { kind: "handle", handle: "cy-lane" }, 25);
    await hand(cy, "p3", person("ana"), 26);
    await hand(ana, "p5", { kind: "handle", handle: "di-lane" }, 27);
    await hand(ana, "p5", person("di"), 28);
    await hand(ana, "p4", person("di"), 9);

    drop("p1", "cy");
    drop("p1", "di");
    const viewed = recordProjectSchema.parse(
      fixture.values.get("projectRecords/p3"),
    );
    fixture.seed("projectRecords/p3", {
      ...viewed,
      members: { ...viewed.members, cy: "viewer" },
    });
    // A link whose project is gone, and a stored handoff that doesn't read.
    fixture.seed("recordTeamLinks/gone", {
      projectId: "gone",
      teamId: "t1",
      linkedAt: at(7).toISOString(),
      granted: [],
    });
    fixture.seed("recordHandoffs/broken", { projectId: "p6", open: true });

    // p1 has more than one page after the cursor; p3 has one before it.
    for (let i = 0; i < 30; i += 1) {
      change("p1", i, 30 + i);
    }
    change("p3", 1, 1);
    change("p3", 2, 40);

    const states = [...fixture.values]
      .filter(([path]) => path.startsWith("recordHandoffs/"))
      .flatMap(([, doc]) => handoffSchema.safeParse(doc).data?.state ?? []);
    expect(new Set(states)).toEqual(
      new Set([
        "submitted",
        "working",
        "input-required",
        "completed",
        "failed",
        "canceled",
      ]),
    );

    const all: string[] = [];
    for (const grant of [
      ana,
      bo,
      cy,
      personGrant("di"),
      koda,
      { ...koda, projectIds: ["p2", "p3"] },
    ]) {
      for (const since of [undefined, SINCE, `${at(45).toISOString()}~0`]) {
        const now = await readTeamCatchUp(fixture.db, grant, "t1", since, NOW);
        expect(now).toEqual(await catchUpByListing(grant, since));
        all.push(JSON.stringify(now));
      }
    }
    // A key none of whose projects is in the team doesn't know the team.
    await expect(
      readTeamCatchUp(
        fixture.db,
        { ...koda, projectIds: [] },
        "t1",
        undefined,
        NOW,
      ),
    ).rejects.toMatchObject({ code: "not-found" });
    // The seeds reached the cases that differ by reader.
    const words = all.join("\n");
    expect(words).toContain('"from":"Someone"');
    expect(words).toContain('"to":"Name of di"');
    expect(words).toContain("The printer (outside the team)");
    expect(words).toContain("From Name of ana");
    expect(words).toContain("From Koda (Name of bo's agent)");
    expect(words).toContain('"more":true');
    expect(words).not.toContain("Private detail");
  });

  it("refuses whoever isn't on the team, and a key with no team scope", async () => {
    project("p1", { ana: "owner", zed: "owner" }, 1);
    await expect(
      readTeamCatchUp(fixture.db, personGrant("zed"), "t1", undefined, NOW),
    ).rejects.toMatchObject({ code: "not-found" });
    await expect(
      readTeamCatchUp(
        fixture.db,
        { ...key("koda01", "ana", "Koda"), scopes: ["read", "record"] },
        "t1",
        undefined,
        NOW,
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
  });

  it("reads one query a project and a handful besides", async () => {
    const tripsFor = async (count: number) => {
      for (let i = 0; i < count; i += 1) {
        project(`p${i}`, { ana: "owner", bo: "contributor" }, i);
        await hand(ana, `p${i}`, { kind: "person", id: "bo" }, i + 1);
      }
      const before = fixture.trips();
      const { open } = await readTeamCatchUp(
        fixture.db,
        ana,
        "t1",
        undefined,
        NOW,
      );
      const taken = fixture.trips() - before;
      expect(new Set(open.map((handoff) => handoff.projectId)).size).toBe(
        count,
      );
      return taken;
    };
    // The team, membership, its links, its projects, everyone's names.
    expect(await tripsFor(2)).toBe(2 + 5);
    expect(await tripsFor(20)).toBe(20 + 5);
  });
});
