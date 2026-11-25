// Local-emulator fixtures for vouches, one per state the screens must hold up
// in: shown on a project, shown on the person's page only, hidden by the
// owner, hidden by moderation, one the witness can still take back, and a link
// nobody has opened. Fixture data only; the seed refuses to run against
// anything but the emulator.

import { doc, setDoc } from "firebase/firestore";
import { createHash } from "node:crypto";

const DAY = 86_400_000;
const DEV_PROJECT = "dev-proj-public";

/** Open /vouch/take-back/<this> on the dev server to take the seeded vouch back. */
export const SEED_TAKE_BACK_SECRET = "seed-take-back-secret-0000000000000";
/** Open /vouch/<this> to fill in the form as a witness. */
export const SEED_OPEN_VOUCH_TOKEN = "dev-vouch-open-token";

function received(uid, id, fields, daysAgo) {
  const at = new Date(Date.now() - daysAgo * DAY);
  return {
    id,
    builderId: uid,
    token: `${id}-token`,
    createdAt: at,
    completedAt: at,
    ...fields,
  };
}

export async function seedVouches(db, uid) {
  const vouches = [
    received(
      uid,
      "dev-vouch-profile",
      {
        authorName: "Maya Okafor",
        authorRole: "Design lead, Lakeside Robotics",
        relationship: "Employer / Manager",
        contribution: "Rebuilt our scouting dashboard in two weeks.",
        text: "Rebuilt our scouting dashboard in two weeks.",
      },
      6,
    ),
    received(
      uid,
      "dev-vouch-owner-hid",
      {
        authorName: "Chris Delgado",
        authorRole: null,
        relationship: "Classmate",
        contribution: "Pair-programmed the data model with me.",
        text: "Pair-programmed the data model with me.",
        visible: false,
        hiddenBy: "owner",
      },
      9,
    ),
    received(
      uid,
      "dev-vouch-moderated",
      {
        authorName: "Avery Stone",
        authorRole: null,
        relationship: "Other",
        contribution: "Held back by Buffalo Projects moderation.",
        text: "Held back by Buffalo Projects moderation.",
        visible: false,
      },
      12,
    ),
    received(
      uid,
      "dev-vouch-takeback",
      {
        projectId: DEV_PROJECT,
        authorName: "Sam Ortiz",
        authorRole: "Coach",
        relationship: "Mentor",
        contribution: "Watched the rink-side demo and asked for it twice.",
        text: "Watched the rink-side demo and asked for it twice.",
        takeBackHash: createHash("sha256")
          .update(SEED_TAKE_BACK_SECRET)
          .digest("hex"),
      },
      3,
    ),
  ];
  for (const vouch of vouches) {
    await setDoc(doc(db, "vouches", vouch.id), vouch);
    await setDoc(doc(db, "vouchTokens", vouch.token), {
      token: vouch.token,
      builderId: uid,
      vouchId: vouch.id,
      projectId: vouch.projectId ?? null,
      createdAt: vouch.createdAt,
      expiresAt: new Date(Date.now() + 30 * DAY),
      redeemed: true,
      redeemedVouchId: vouch.id,
    });
  }

  // A link nobody has opened yet.
  await setDoc(doc(db, "vouches", "dev-vouch-open"), {
    id: "dev-vouch-open",
    builderId: uid,
    projectId: DEV_PROJECT,
    token: SEED_OPEN_VOUCH_TOKEN,
    authorName: null,
    authorRole: null,
    text: null,
    createdAt: new Date(),
    completedAt: null,
  });
  await setDoc(doc(db, "vouchTokens", SEED_OPEN_VOUCH_TOKEN), {
    token: SEED_OPEN_VOUCH_TOKEN,
    builderId: uid,
    vouchId: "dev-vouch-open",
    projectId: DEV_PROJECT,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 30 * DAY),
    redeemed: false,
    note: "Tell them what you saw at the rink.",
  });
}
