import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { LinkOff } from "../../app/(link)/s/[token]/LinkOff";
import SharedProjectPage, {
  generateMetadata,
} from "../../app/(link)/s/[token]/page";

import { ProjectView } from "@/profile/public/record/ProjectView";
import {
  projectRef,
  RECORD_COLLECTIONS,
} from "@/projectRecord/collectionsStore";
import { turnOffShareLink, turnOnShareLink } from "@/projectRecord/shareLinks";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  personGrant,
  recordEvents,
  setPublished,
} from "@/projectRecord/store";

vi.hoisted(() => {
  // The page reads through the app's own Admin SDK: point it at this
  // suite's emulator before that module reads its configuration.
  process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] = "1";
  process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] = "demo-buffalo-record";
});

/**
 * The page a project link opens, rendered by the server on real Firestore.
 * The next release writes its project links exactly as this one does, and
 * adds result links, so after a rollback every link it sent opens here. The
 * props a client component receives are what reaches the browser (its HTML
 * and its payload), so they must hold the project's own evidence and nothing
 * about who owns it, whoever made the link.
 */

/** Every key a project link may send the browser, at every depth. Nothing else parses. */
const sourceSent = z.strictObject({ kind: z.string(), label: z.string() });
const evidenceSent = {
  // Only that a source said it and isn't shown: never which one.
  sourceHidden: z.boolean(),
  id: z.string(),
  at: z.string(),
  checkedAt: z.string(),
  url: z.string().nullable(),
  source: sourceSent.nullable(),
  sourced: z.boolean(),
  published: z.boolean(),
  publishable: z.boolean(),
};
const projectSent = z.strictObject({
  link: z.string(),
  project: z.strictObject({
    name: z.string(),
    description: z.string(),
    stage: z.string(),
    picture: z.string().nullable(),
    lastSourcedAt: z.string().nullable(),
    sources: z.array(
      z.strictObject({
        kind: z.string(),
        label: z.string(),
        url: z.string().nullable(),
      }),
    ),
    facts: z.array(
      z.strictObject({
        ...evidenceSent,
        name: z.string(),
        value: z.string(),
        unit: z.string(),
      }),
    ),
    lines: z.array(
      z.strictObject({ ...evidenceSent, kind: z.string(), title: z.string() }),
    ),
    unconfirmed: z.boolean(),
  }),
});

let db: Firestore;
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 12, 16, minutes));

const OWNER = "spl-owner-uid";
const CONTRIBUTOR = "spl-contrib-uid";
const OWNER_SAYS = [
  OWNER,
  CONTRIBUTOR,
  "Rosalind Vantongeren",
  "rosalind-vt",
  "Bakes bread at night and ships lamps by day.",
  "rosalind.vt@example.test",
  "https://rosalind.example.test/",
  "https://avatars.example.test/rosalind.png",
  "https://linkedin.example.test/in/rosalind",
  "Lives on Hertel Avenue",
  "/b/",
];

beforeAll(async () => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-shared-page"),
  );
  await db
    .collection("builders")
    .doc(OWNER)
    .set({
      name: "Rosalind Vantongeren",
      handle: "rosalind-vt",
      email: "rosalind.vt@example.test",
      privacy: "public",
      bio: "Bakes bread at night and ships lamps by day.",
      avatarUrl: "https://avatars.example.test/rosalind.png",
      socialLinks: {
        website: "https://rosalind.example.test/",
        linkedin: "https://linkedin.example.test/in/rosalind",
      },
      contact: { kind: "email", url: "rosalind.vt@example.test" },
      placeEvidence: {
        text: "Lives on Hertel Avenue",
        source: "https://rosalind.example.test/about",
        checkedAt: at(0).toISOString(),
      },
    });
  await db.collection("handleIndex").doc("rosalind-vt").set({ uid: OWNER });
});
afterAll(async () => {
  await db.terminate();
});

async function seededProject(repo: string) {
  const owner = personGrant(OWNER);
  const project = await createProject(
    db,
    owner,
    { name: "Lamplight", line: "Lamps for porches.", status: "active" },
    at(0),
  );
  const source = await attachSource(
    db,
    owner,
    project.id,
    {
      kind: "repo",
      ref: `https://github.com/lamplight-co/${repo}`,
      countsPublicly: true,
    },
    at(0),
  );
  const [shown] = await recordEvents(
    db,
    {
      actor: { kind: "source", sourceId: source.id, adapter: "github" },
      principalId: OWNER,
      scopes: ["read", "record"],
      projectIds: [project.id],
    },
    project.id,
    [
      {
        clientId: "spl-release",
        kind: "release",
        title: "Porch lamp v2 shipped",
        at: at(1).toISOString(),
        sourceId: source.id,
      },
      {
        clientId: "spl-commit",
        kind: "commit",
        title: "Unpublished wiring notes",
        at: at(1).toISOString(),
        sourceId: source.id,
      },
    ],
    at(1),
  );
  await setPublished(db, owner, project.id, [shown!.id], true, at(2));
  await changeProjectMembers(
    db,
    owner,
    project.id,
    { add: { "spl-viewer-uid": "viewer" } },
    at(2),
  );
  // What the next release stores beside it: a contributor and a result link.
  await projectRef(db, project.id).update({
    [`members.${CONTRIBUTOR}`]: "contributor",
    memberIds: [OWNER, "spl-viewer-uid", CONTRIBUTOR],
  });
  const resultToken = "r".repeat(30) + "sp";
  await db
    .collection(RECORD_COLLECTIONS.shareLinks)
    .doc(resultToken)
    .set({
      projectId: project.id,
      ownerUid: OWNER,
      createdAt: at(3).toISOString(),
      result: { eventId: shown!.id, digest: "d".repeat(64) },
    });
  return {
    id: project.id,
    shownId: shown!.id,
    resultToken,
    unpublished: "Unpublished wiring notes",
  };
}

function open(token: string) {
  return SharedProjectPage({ params: Promise.resolve({ token }) });
}

describe("the page a project link opens", () => {
  it("carries the project's own evidence and nothing about who owns it, for a link from either release", async () => {
    const project = await seededProject("porch");
    // Written by the next release: the same document this release writes.
    const fromOtherRelease = "n".repeat(30) + "sp";
    await db
      .collection(RECORD_COLLECTIONS.shareLinks)
      .doc(fromOtherRelease)
      .set({
        projectId: project.id,
        ownerUid: OWNER,
        createdAt: at(3).toISOString(),
        opens: [at(4).toISOString()],
      });
    const sentHere = await turnOnShareLink(
      db,
      personGrant(OWNER),
      project.id,
      at(3),
    );

    for (const token of [fromOtherRelease, sentHere]) {
      const page = await open(token);
      expect(page.type).toBe(ProjectView);
      const sent = projectSent.parse(page.props);
      expect(sent.link).toBe(token);
      expect(sent.project.name).toBe("Lamplight");
      expect(sent.project.lines.map((line) => line.title)).toEqual([
        "Porch lamp v2 shipped",
      ]);
      const payload = JSON.stringify(page.props);
      for (const said of [...OWNER_SAYS, project.id, project.unpublished]) {
        expect(payload).not.toContain(said);
      }
    }
    const metadata = await generateMetadata({
      params: Promise.resolve({ token: sentHere }),
    });
    expect(JSON.stringify(metadata)).not.toMatch(/rosalind|Lamplight/iu);
    expect(metadata.robots).toEqual({
      index: false,
      follow: false,
      nocache: true,
    });
  });

  it("says the link was turned off, and nothing else, for a result link, a turned-off link or a token that never existed", async () => {
    const project = await seededProject("garden");
    const token = await turnOnShareLink(
      db,
      personGrant(OWNER),
      project.id,
      at(3),
    );
    await turnOffShareLink(db, personGrant(OWNER), project.id);
    for (const gone of [
      project.resultToken,
      token,
      "x".repeat(32),
      "not a token",
    ]) {
      const page = await open(gone);
      expect(page.type).toBe(LinkOff);
      expect(page.props).toEqual({});
    }
  });
});
