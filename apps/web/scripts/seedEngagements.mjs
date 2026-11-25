// Local-emulator fixtures for taking part in projects: a person and an
// Organization as the other party, in every state the screens must hold up in.
// Fixture data only; the seed refuses to run against anything but the emulator.

import { doc, setDoc } from "firebase/firestore";
import { createHash } from "node:crypto";

const ORG = "organization:buffalo-test";
const DEV_PROJECT = "dev-proj-public";
const DAY = 86_400_000;

/** The same hash the service uses, so seeded ids match the ones it computes. */
function engagementId({
  partyKind,
  partyId,
  ownerId,
  projectId,
  role,
  briefId,
}) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        partyKind,
        partyId,
        ownerId,
        projectId,
        role,
        briefId ?? "",
      ]),
    )
    .digest("hex");
}

function askFingerprint({ kind, title, text, reach, expiresOn }) {
  return createHash("sha256")
    .update(JSON.stringify([kind, title, text, reach, expiresOn]))
    .digest("hex");
}

function publicBuilder(now, uid, fields) {
  return {
    uid,
    privacy: "public",
    role: "builder",
    mode: "solo",
    track: "builder",
    currentWeek: 1,
    showInDirectory: true,
    logVisible: true,
    onboardingCompleted: true,
    tags: [],
    createdAt: new Date(now.getTime() - 40 * DAY),
    lastActiveAt: now,
    ...fields,
  };
}

async function seedAsk(db, now, { id, ownerId, projectId, kind, title, text }) {
  const expiresOn = new Date(now.getTime() + 20 * DAY)
    .toISOString()
    .slice(0, 10);
  const content = { kind, title, text, reach: null, expiresOn };
  await setDoc(doc(db, "projectAskPublications", id), {
    id,
    ownerId,
    revision: 2,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    project: { ownerId, projectId },
    ...content,
    publication: "published",
    lifecycle: "open",
    resolution: null,
    sourceFingerprint: askFingerprint(content),
    approvedAt: now.toISOString(),
  });
}

function engagement(now, fields) {
  const at = (days) => new Date(now.getTime() - days * DAY).toISOString();
  const base = {
    revision: 2,
    createdAt: at(5),
    updatedAt: at(1),
    brief: null,
    updates: [],
    decision: null,
    delivery: null,
    confirmedAt: null,
    acceptedAt: null,
    credit: { project: true, party: true },
    ...fields,
  };
  return {
    ...base,
    id: engagementId({ ...fields, briefId: fields.brief?.id ?? null }),
  };
}

export async function seedEngagements(db, devUid) {
  const now = new Date();
  const at = (days) => new Date(now.getTime() - days * DAY).toISOString();

  await setDoc(
    doc(db, "builders", "fixture-dan"),
    publicBuilder(now, "fixture-dan", {
      name: "Dan Reyes",
      handle: "dan-reyes",
      oneLiner: "Paints walls and builds market stalls.",
    }),
  );
  await setDoc(doc(db, "builders", "fixture-dan", "projects", "stall"), {
    id: "stall",
    builderId: "fixture-dan",
    title: "Market stall",
    description: "A fold-flat stall for the Broadway Market.",
    privacy: "public",
    slug: "market-stall",
    createdAt: new Date(now.getTime() - 30 * DAY),
    lastActiveAt: now,
  });
  await setDoc(
    doc(db, "builders", "fixture-maya"),
    publicBuilder(now, "fixture-maya", {
      name: "Maya Chen",
      handle: "maya-chen",
      oneLiner: "Paints murals on Buffalo walls.",
    }),
  );
  await setDoc(doc(db, "builders", "fixture-maya", "projects", "mural"), {
    id: "mural",
    builderId: "fixture-maya",
    title: "Mural wall",
    description: "The east wall on Elmwood.",
    privacy: "public",
    slug: "mural-wall",
    createdAt: new Date(now.getTime() - 30 * DAY),
    lastActiveAt: now,
  });

  // The dev builder's Grid entry for its public project is the Work Project.
  await setDoc(
    doc(db, "builders", devUid, "projectImport", "state"),
    { workProjectIds: { "example/pucktracker": DEV_PROJECT } },
    { merge: true },
  );

  await seedAsk(db, now, {
    id: "ask-dev-help",
    ownerId: devUid,
    projectId: DEV_PROJECT,
    kind: "need",
    title: "A second pair of hands at the rink",
    text: "Someone to help tag shots during Saturday games.",
  });
  await seedAsk(db, now, {
    id: "ask-maya-hands",
    ownerId: "fixture-maya",
    projectId: "mural",
    kind: "need",
    title: "Priming the east wall",
    text: "Two hands to prime before the weather turns.",
  });
  await seedAsk(db, now, {
    id: "ask-dan-stall",
    ownerId: "fixture-dan",
    projectId: "stall",
    kind: "need",
    title: "Someone to track the stall's takings",
    text: "A small tool to count the day's sales.",
  });

  await setDoc(doc(db, "organizationsV2", ORG, "offerings", "brief-1"), {
    id: "brief-1",
    organizationId: ORG,
    title: "Rink schedule page",
    kind: "project",
    description: "A page where the club posts the week's ice times.",
    audience: "Builders",
    action: "Volunteer",
    url: "https://example.com/rink",
    deadline: null,
    maintainerId: null,
    state: "published",
    revision: 2,
    createdAt: at(10),
    updatedAt: at(10),
    publishedAt: at(10),
    publishedFields: {
      title: "Rink schedule page",
      kind: "project",
      description: "A page where the club posts the week's ice times.",
      audience: "Builders",
      action: "Volunteer",
      url: "https://example.com/rink",
      deadline: null,
      maintainerId: null,
    },
    clicks: 0,
  });

  const dev = {
    ownerId: devUid,
    projectId: DEV_PROJECT,
    projectTitle: "PuckTracker",
  };
  const rows = [
    // Delivered to the Organization: its team accepts or asks for changes.
    engagement(now, {
      ...dev,
      partyKind: "organization",
      partyId: ORG,
      role: "requester",
      brief: {
        source: "offering",
        id: "brief-1",
        title: "Rink schedule page",
        description: "A page where the club posts the week's ice times.",
        deadline: null,
      },
      state: "delivered",
      revision: 5,
      proposal: {
        side: "project",
        actorId: devUid,
        message: "Two Tuesdays.",
        at: at(6),
      },
      decision: {
        kind: "confirmed",
        side: "party",
        actorId: "steward",
        note: "",
        at: at(5),
      },
      delivery: {
        at: at(1),
        side: "project",
        actorId: devUid,
        text: "The schedule page is live.",
        url: "https://example.com/rink",
      },
      updates: [
        {
          at: at(3),
          side: "party",
          actorId: "steward",
          text: "Ice times change on Fridays.",
          url: null,
        },
      ],
      confirmedAt: at(5),
    }),
    // A person who helped, agreed by both and shown on both pages.
    engagement(now, {
      ...dev,
      partyKind: "builder",
      partyId: "fixture-dan",
      role: "contributor",
      state: "active",
      proposal: {
        side: "project",
        actorId: devUid,
        message: "Dan tagged shots all season.",
        at: at(8),
      },
      decision: {
        kind: "confirmed",
        side: "party",
        actorId: "fixture-dan",
        note: "",
        at: at(7),
      },
      confirmedAt: at(7),
    }),
    // Dan helped on Maya's listed project: it shows on his page too.
    engagement(now, {
      ownerId: "fixture-maya",
      projectId: "mural",
      projectTitle: "Mural wall",
      partyKind: "builder",
      partyId: "fixture-dan",
      role: "contributor",
      state: "active",
      proposal: {
        side: "party",
        actorId: "fixture-dan",
        message: "I primed the east wall.",
        at: at(9),
      },
      decision: {
        kind: "confirmed",
        side: "project",
        actorId: "fixture-maya",
        note: "",
        at: at(8),
      },
      credit: { project: true, party: true },
      confirmedAt: at(8),
    }),
    // A person asking to be credited: waits for the dev builder to confirm.
    engagement(now, {
      ...dev,
      partyKind: "builder",
      partyId: "fixture-maya",
      role: "user",
      state: "proposed",
      revision: 1,
      proposal: {
        side: "party",
        actorId: "fixture-maya",
        message: "I use the heatmap every week.",
        at: at(1),
      },
      credit: { project: false, party: true },
    }),
    // The Organization offering support: waits for the dev builder.
    engagement(now, {
      ...dev,
      partyKind: "organization",
      partyId: ORG,
      role: "host",
      state: "proposed",
      revision: 1,
      proposal: {
        side: "party",
        actorId: "steward",
        message: "We gave the club the rink time.",
        at: at(2),
      },
      credit: { project: false, party: true },
    }),
    // Maya names the dev builder: it waits on the dev builder's word as a person.
    engagement(now, {
      ownerId: "fixture-maya",
      projectId: "mural",
      projectTitle: "Mural wall",
      partyKind: "builder",
      partyId: devUid,
      role: "contributor",
      state: "proposed",
      revision: 1,
      proposal: {
        side: "project",
        actorId: "fixture-maya",
        message: "You primed the east wall.",
        at: at(1),
      },
      credit: { project: true, party: false },
    }),
  ];
  for (const row of rows) {
    await setDoc(doc(db, "projectEngagements", row.id), row);
  }
}
