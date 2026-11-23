// Local-emulator fixtures for the public builder page, one per state the page
// must hold up in: a Grid with a live project and one still building
// (dev-builder), exactly one project, nothing yet, and a long record with
// long names and many projects. Fixture data only; the seed refuses to run
// against anything but the emulator.

import { doc, setDoc } from "firebase/firestore";

const DAY = 86_400_000;

function iso(now, days) {
  return new Date(now.getTime() - days * DAY).toISOString();
}

/** One Grid entry, shaped like a GitHub read. */
function repo(now, owner, name, extra = {}) {
  return {
    fullName: `${owner}/${name}`,
    name,
    owner,
    ownerIsOrg: false,
    private: false,
    description: null,
    topics: [],
    languages: ["TypeScript"],
    liveUrl: null,
    liveUrlSource: null,
    liveStatus: null,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    pictureUrl: null,
    lastCommit: {
      sha: "abc1234",
      message: "Ship the next piece",
      at: iso(now, 1),
      author: owner,
    },
    pushedAt: iso(now, 1),
    commits30d: 12,
    commitsCapped: false,
    agentCommits30d: 4,
    activeDays30d: 8,
    commitsByDay: Array.from({ length: 30 }, (_, day) =>
      day % 3 === 0 ? 2 : 0,
    ),
    people: [owner],
    agents: ["Claude"],
    stage: "building",
    findings: [],
    ...extra,
  };
}

/** A live repository: its address answers and production deploys pass. */
function live(now, owner, name, url, extra = {}) {
  return repo(now, owner, name, {
    liveUrl: url,
    liveUrlSource: "homepage",
    liveStatus: 200,
    lastDeploy: {
      environment: "Production",
      state: "success",
      at: iso(now, 2),
    },
    deployHistory: ["s", "s", "s"],
    stage: "live",
    ...extra,
  });
}

/** Something added by name alone: an idea with no address yet. */
function idea(now, name) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return repo(now, "link", `named-${slug}`, {
    name,
    languages: [],
    lastCommit: null,
    commits30d: 0,
    agentCommits30d: 0,
    activeDays30d: 0,
    commitsByDay: [],
    people: [],
    agents: [],
    pushedAt: iso(now, 6),
  });
}

function shownPublicly(projects) {
  return Object.fromEntries(
    projects.map((project) => [
      project.fullName,
      { show: true, public: true, sharing: "public" },
    ]),
  );
}

async function writeGrid(db, uid, login, now, projects, linked = []) {
  await setDoc(doc(db, "builders", uid, "projectImport", "state"), {
    login,
    importedAt: now.toISOString(),
    source: "oauth",
    projects,
    linked,
    choices: shownPublicly([...projects, ...linked]),
  });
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

export async function seedProfileStates(db, devUid) {
  const now = new Date();

  // dev-builder: one live project the written Project names, one building.
  await writeGrid(db, devUid, "example", now, [
    live(now, "example", "pucktracker", "https://example.com", {
      description: "Real-time shot heatmaps for the rink iPad.",
      commits30d: 18,
    }),
    repo(now, "example", "rink-schedule", { commits30d: 5 }),
  ]);

  // Exactly one thing made.
  await setDoc(
    doc(db, "builders", "fixture-one-thing"),
    publicBuilder(now, "fixture-one-thing", {
      name: "Rosa Delgado",
      handle: "one-thing",
      oneLiner: "Makes a tide of small tools for Buffalo bakeries.",
      socialLinks: { github: "https://github.com/rosadelgado" },
      githubUsername: "rosadelgado",
    }),
  );
  await writeGrid(db, "fixture-one-thing", "rosadelgado", now, [
    live(now, "rosadelgado", "proof-timer", "https://example.org", {
      description: "Proofing timers bakers can read across the room.",
    }),
  ]);

  // Nothing on the record yet.
  await setDoc(
    doc(db, "builders", "fixture-empty-record"),
    publicBuilder(now, "fixture-empty-record", {
      name: "Sam Okafor",
      handle: "empty-record",
    }),
  );

  // The long record: long names, long lines, many projects, ideas too.
  const longOwner = "konstantinopoulou-wojcik";
  await setDoc(
    doc(db, "builders", "fixture-long-record"),
    publicBuilder(now, "fixture-long-record", {
      name: "Alexandria Konstantinopoulou-Wójcik Fitzgerald-Nakamura",
      handle: "long-record",
      oneLiner:
        "Builds scheduling, inventory and payment tools for independent grocers, food co-ops and the farmers who supply them across Western New York, mostly at night after closing.",
      bio: "Fifteen years running a co-op's back office before writing the software it always needed. Everything here started as a spreadsheet someone was tired of.",
      tags: [
        "TypeScript",
        "Postgres",
        "Point of sale",
        "Logistics",
        "Co-ops",
        "Payments",
        "Inventory",
      ],
      socialLinks: {
        github: `https://github.com/${longOwner}`,
        website: "https://example.net/a-very-long-path/that-keeps-going",
      },
      githubUsername: longOwner,
    }),
  );
  const many = [
    live(
      now,
      longOwner,
      "cooperative-inventory-reconciliation-service",
      "https://example.net",
      {
        description:
          "Nightly reconciliation between the register, the walk-in and the supplier invoices.",
        commits30d: 96,
        commitsCapped: true,
      },
    ),
    live(now, longOwner, "farm-share-pickup", "https://example.com/pickup"),
    repo(now, longOwner, "supplier-invoice-ocr", { commits30d: 31 }),
    repo(now, longOwner, "shelf-label-printer-bridge", { commits30d: 2 }),
    repo(now, longOwner, "member-hours-ledger", {
      commits30d: 0,
      activeDays30d: 0,
      commitsByDay: [],
      lastCommit: {
        sha: "def5678",
        message: "Last change",
        at: iso(now, 70),
        author: longOwner,
      },
      pushedAt: iso(now, 70),
    }),
    repo(now, longOwner, "delivery-route-planner-for-rural-drops", {
      commits30d: 9,
    }),
    repo(now, longOwner, "sms-low-stock-alerts", { commits30d: 4 }),
    repo(now, longOwner, "co-op-board-minutes", { commits30d: 1 }),
    live(now, longOwner, "bulk-bin-price-tags", "https://example.org/tags", {
      lastDeploy: {
        environment: "Production",
        state: "failure",
        at: iso(now, 1),
      },
      deployHistory: ["f", "s", "s"],
    }),
  ];
  await writeGrid(db, "fixture-long-record", longOwner, now, many, [
    idea(
      now,
      "A shared walk-in cooler schedule for three co-ops on the same block",
    ),
    idea(now, "Ugly-produce marketplace"),
  ]);
}
