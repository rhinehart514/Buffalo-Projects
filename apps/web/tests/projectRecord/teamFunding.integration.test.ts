import { companyFactsOf } from "@buffalo/schema";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { listOpenFunding } from "@/funding/catalog";
import { readProjectFunding } from "@/projectRecord/funding";
import { readSignals } from "@/projectRecord/signalStore";
import {
  actOnLoop,
  changeBrief,
  changeProjectMembers,
  createProject,
  loadProject,
  mintAgentKey,
  personGrant,
  readBrief,
  readChanges,
  recordEvents,
  verifyAgentKey,
} from "@/projectRecord/store";
import { todayIso } from "@/time/buffaloDate";

/**
 * Two people on one Project, each with their own agent key. Agent A ships,
 * agent B wakes on it and catches up from the record, both agents' people
 * confirm company facts once, and a real /funding program becomes a draft a
 * person sends, recorded so neither agent sends it twice.
 */

let db: Firestore;
const jo = personGrant("tf-jo");
const nia = personGrant("tf-nia");
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 8, 14, minutes));
const START = "0.000000000";

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-team-funding"),
  );
  db.settings({ ignoreUndefinedProperties: true });
});
afterAll(async () => {
  await db.terminate();
});

async function agentOf(holder: string, label: string) {
  const { token } = await mintAgentKey(
    db,
    holder,
    { label, scopes: ["read", "record", "loops"], projectIds: null },
    at(0),
  );
  const grant = await verifyAgentKey(db, token, at(0));
  if (!grant) {
    throw new Error("key did not verify");
  }
  return grant;
}

const news = async (
  grant: Parameters<typeof readSignals>[1],
  projectId: string,
) =>
  (
    await readSignals(db, grant, { since: START, waitSeconds: 0 }, at(59))
  ).signals
    .filter((signal) => signal.projectId === projectId)
    .map((signal) => [signal.kind, signal.title]);

/** A program on /funding today whose stated rules decide on where a company is. */
function aRealProgram(today: string) {
  const open = listOpenFunding(today);
  const program =
    open.find((p) => p.rules.some((rule) => rule.kind === "place")) ??
    open.find((p) => p.rules.some((rule) => rule.kind !== "note"));
  if (!program) {
    throw new Error("No open /funding program states a rule to decide on");
  }
  return program;
}

describe("a team's agents, from a shipped change to a funding submission", () => {
  it("wakes the teammate, fills company facts once, drafts, and records the submission", async () => {
    const created = await createProject(
      db,
      jo,
      { name: "Team funding", line: "", status: "active" },
      at(0),
    );
    await changeProjectMembers(
      db,
      jo,
      created.id,
      { add: { "tf-nia": "owner" } },
      at(0),
    );
    const id = created.id;
    const agentA = await agentOf("tf-jo", "claude-code");
    const agentB = await agentOf("tf-nia", "cursor");

    // B starts from now: an empty project still gives a cursor to follow.
    const start = await readChanges(db, agentB, id, {
      since: undefined,
      limit: 100,
      now: at(0),
    });
    expect(start.changes).toEqual([]);
    expect(start.cursor).not.toBeNull();

    // A ships. B wakes on it; A never hears about its own move.
    await recordEvents(
      db,
      agentA,
      id,
      [
        {
          clientId: "deploy-v2",
          kind: "deploy",
          title: "v2 live with sign-in",
          url: "https://team-funding.example.test/",
          data: { surface: "site", undo: "redeploy v1" },
        },
      ],
      at(1),
    );
    expect(await news(agentB, id)).toContainEqual([
      "shipped",
      "Shipped: v2 live with sign-in",
    ]);
    expect(
      (await news(agentA, id)).filter(([kind]) => kind === "shipped"),
    ).toEqual([]);

    // B catches up on exactly what changed, from the cursor it held.
    const caughtUp = await readChanges(db, agentB, id, {
      since: start.cursor ?? undefined,
      limit: 100,
      now: at(1),
    });
    const deploy = caughtUp.changes.find((change) => change.kind === "deploy");
    expect(deploy).toMatchObject({
      summary: "v2 live with sign-in",
      url: "https://team-funding.example.test/",
      holderId: "tf-jo",
      by: { kind: "agent", label: "claude-code" },
      delta: { surface: "site", undo: "redeploy v1" },
    });
    // A change under a minute old comes again (same id), so a write still
    // committing is never skipped; once it settles, nothing repeats.
    const again = await readChanges(db, agentB, id, {
      since: caughtUp.cursor ?? undefined,
      limit: 100,
      now: at(3),
    });
    expect(again.changes.map((change) => change.id)).toContain(deploy!.id);
    expect(
      (
        await readChanges(db, agentB, id, {
          since: again.cursor ?? undefined,
          limit: 100,
          now: at(3),
        })
      ).changes,
    ).toEqual([]);

    // A real check turning red, then green again, reaches B.
    for (const [minute, result] of [
      [2, "pass"],
      [3, "fail"],
      [4, "pass"],
    ] as const) {
      await recordEvents(
        db,
        agentA,
        id,
        [
          {
            clientId: `smoke-${minute}`,
            kind: "check",
            title: `Smoke test ${result}`,
            data: { name: "smoke", result },
          },
        ],
        at(minute),
      );
    }
    const checkNews = (await news(agentB, id)).filter(([kind]) =>
      String(kind).startsWith("check-"),
    );
    expect(checkNews).toEqual([
      ["check-failed", "Smoke test fail"],
      ["check-fixed", "Smoke test pass"],
    ]);

    // B proposes company facts; a malformed one is refused with the fix.
    await expect(
      changeBrief(
        db,
        agentB,
        id,
        { op: "propose", section: "company", text: "place: buffalo" },
        at(5),
      ),
    ).rejects.toThrow(/place takes one of buffalo-city/u);
    const proposed = [
      "place: buffalo-city",
      "founded: 2025-03",
      "team_size: 3",
      "raised: 0",
      "sector: software",
      "certifications: none",
    ];
    for (const text of proposed) {
      await changeBrief(
        db,
        agentB,
        id,
        {
          op: "propose",
          section: "company",
          text,
          reason: "Nia said so in chat",
        },
        at(5),
      );
    }
    // The owners hear each one; nothing counts until a person accepts it.
    const asked = (await news(jo, id)).filter(([kind]) => kind === "question");
    expect(asked).toContainEqual([
      "question",
      "Company fact to confirm: place: buffalo-city",
    ]);
    expect(companyFactsOf((await loadProject(db, id)).brief).lines).toEqual([]);
    for (const line of (await loadProject(db, id)).brief.lines) {
      if (line.state === "proposed") {
        await changeBrief(db, jo, id, { op: "accept", lineId: line.id }, at(6));
      }
    }
    // A person corrects one fact: one line per key, the newer one stands.
    await changeBrief(
      db,
      nia,
      id,
      { op: "write", section: "company", text: "team_size: 4" },
      at(7),
    );
    const company = companyFactsOf((await loadProject(db, id)).brief);
    expect(company.lines.map((entry) => entry.line.text)).toEqual([
      "place: buffalo-city",
      "founded: 2025-03",
      "team_size: 4",
      "raised: 0",
      "sector: software",
      "certifications: none",
    ]);

    // A reads funding for the project: a real program, answered from the facts.
    const today = todayIso();
    const program = aRealProgram(today);
    const overview = await readProjectFunding(db, agentA, id, {
      programId: undefined,
      today,
      now: at(8),
    });
    if (!("programs" in overview)) {
      throw new Error("expected the overview");
    }
    expect(overview.missing.map((m) => m.key)).not.toContain("place");
    expect(overview.programs.find((p) => p.id === program.id)).toMatchObject({
      submitted: false,
    });
    const packet = await readProjectFunding(db, agentA, id, {
      programId: program.id,
      today,
      now: at(8),
    });
    if (!("requirements" in packet)) {
      throw new Error("expected a packet");
    }
    expect(packet.program.sourceUrl).toBe(program.sourceUrl);
    for (const requirement of packet.requirements) {
      expect(program.facts.map((fact) => fact.quote)).toContain(
        requirement.quote,
      );
      if (requirement.state === "unknown") {
        expect(requirement.missing?.question).toBeTruthy();
      } else {
        expect(requirement.answeredBy?.confirmedBy).toEqual({
          kind: "person",
          id: expect.stringMatching(/^tf-(jo|nia)$/u),
        });
      }
    }
    const place = packet.requirements.find(
      (r) => r.answeredBy?.key === "place",
    );
    if (program.rules.some((rule) => rule.kind === "place")) {
      expect(place?.answeredBy?.text).toBe("place: buffalo-city");
    }
    expect(packet.evidence).toContainEqual(
      expect.objectContaining({
        what: "Deploy",
        detail: "v2 live with sign-in",
        sourceUrl: "https://team-funding.example.test/",
      }),
    );
    expect(packet.submitted).toEqual([]);

    // A drafts from the packet alone: nobody retyped a fact the record holds.
    const draft = [
      `Application to ${packet.program.name}`,
      ...packet.company.map((fact) => fact.text),
      ...packet.evidence.map((line) => `${line.what}: ${line.detail}`),
    ].join("\n");
    expect(draft).toContain("place: buffalo-city");
    expect(draft).toContain("Deploy: v2 live with sign-in");

    // Sending is outreach: A asks, a person approves and sends it themselves.
    const [request] = await recordEvents(
      db,
      agentA,
      id,
      [
        {
          clientId: `ask-${program.id}`,
          kind: "request",
          title: `Send the ${program.name} application`,
          data: {
            surface: "outreach",
            preview: "https://team-funding.example.test/draft",
          },
        },
      ],
      at(9),
    );
    await actOnLoop(
      db,
      jo,
      id,
      request!.loopId!,
      { action: "close", outcome: "done", evidence: [] },
      at(10),
    );
    await recordEvents(
      db,
      agentA,
      id,
      [
        {
          clientId: `submitted-${program.id}`,
          kind: "submission",
          title: `Jo sent the ${program.name} application`,
          data: {
            programId: program.id,
            receiptUrl: "https://team-funding.example.test/receipt",
          },
        },
      ],
      at(11),
    );

    // B hears it and sees it, so it never sends the same application twice.
    expect(await news(agentB, id)).toContainEqual([
      "submitted",
      `Jo sent the ${program.name} application`,
    ]);
    const after = await readProjectFunding(db, agentB, id, {
      programId: program.id,
      today,
      now: at(12),
    });
    if (!("requirements" in after)) {
      throw new Error("expected a packet");
    }
    expect(after.submitted).toEqual([
      expect.objectContaining({
        programId: program.id,
        holderId: "tf-jo",
        receiptUrl: "https://team-funding.example.test/receipt",
      }),
    ]);
    expect(after.next).toMatch(/already sent this/u);

    // A submission names a real program id, or it isn't recorded.
    await expect(
      recordEvents(
        db,
        agentB,
        id,
        [
          {
            clientId: "bad-submission",
            kind: "submission",
            title: "Sent something",
            data: { programId: "Not An Id" },
          },
        ],
        at(13),
      ),
    ).rejects.toThrow();

    // An outsider's key reads none of it.
    const stranger = await agentOf("tf-stranger", "codex");
    await expect(
      readProjectFunding(db, stranger, id, {
        programId: undefined,
        today,
        now: at(13),
      }),
    ).rejects.toThrow();
  });

  it("tells everyone once when an active project goes quiet", async () => {
    const created = await createProject(
      db,
      jo,
      { name: "Quiet one", line: "", status: "active" },
      at(0),
    );
    await changeProjectMembers(
      db,
      jo,
      created.id,
      { add: { "tf-nia": "owner" } },
      at(0),
    );
    const later = new Date(at(0).getTime() + 15 * 86_400_000);
    await readBrief(db, jo, created.id, later);
    await readBrief(db, nia, created.id, later);
    const quiet = (await news(nia, created.id)).filter(
      ([kind]) => kind === "quiet",
    );
    expect(quiet).toEqual([
      ["quiet", "Nothing moved on Quiet one for 14 days"],
    ]);
  });
});
