import assert from "node:assert/strict";
import { z } from "zod";

import { initializeApp, deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

import {
  assertDesignEmulators,
  DESIGN_EMAIL,
  DESIGN_PASSWORD,
  DESIGN_UID,
} from "./design-sandbox";

const origin = "http://localhost:3010";
assertDesignEmulators(
  "demo-buffalo",
  process.env["FIREBASE_AUTH_EMULATOR_HOST"],
  process.env["FIRESTORE_EMULATOR_HOST"],
);
const app = initializeApp({ projectId: "demo-buffalo" }, "cohort-integration");
const auth = getAuth(app);
const db = getFirestore(app);
const email = "cohort-participant@buffaloprojects.test";
const password = "BuffaloCohort1";
const member = await auth.getUserByEmail(email).catch(() =>
  auth.createUser({
    uid: "cohort-integration-member",
    email,
    password,
    emailVerified: true,
  }),
);
async function token(email: string, password: string) {
  const response = await fetch(
    "http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  const result = z.object({ idToken: z.string() }).parse(await response.json());
  assert(response.ok && result.idToken, "Emulator sign-in failed");
  return result.idToken;
}
const hostToken = await token(DESIGN_EMAIL, DESIGN_PASSWORD);
const memberToken = await token(email, password);
async function call(
  path: string,
  authToken: string | null,
  method = "GET",
  body?: Record<string, string | number | boolean | null>,
  expected = 200,
) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (authToken) headers.set("Authorization", `Bearer ${authToken}`);
  const response = await fetch(origin + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  assert.equal(
    response.status,
    expected,
    `${method} ${path}: ${JSON.stringify(result)}`,
  );
  return result;
}
try {
  const list = await call("/api/manage/cohorts", hostToken);
  let cohort = list.data.find(
    (item: { cohort: { name: string } }) =>
      item.cohort.name === "Builders · Tuesday evenings",
  )?.cohort;
  if (!cohort)
    cohort = (
      await call(
        "/api/manage/cohorts",
        hostToken,
        "POST",
        {
          schemaVersion: 1,
          name: "Builders · Tuesday evenings",
          purpose: "Bring a bottleneck. Leave with a next step.",
          cadence: null,
        },
        201,
      )
    ).data;
  const path = `/api/manage/cohorts/${cohort.id}`;
  const refresh = async () => {
    cohort = (await call(path, hostToken)).data.cohort;
  };
  const memberAccess = await fetch(origin + path, {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  if (memberAccess.status === 404) {
    const invite = (
      await call(
        path + "/invitations",
        hostToken,
        "POST",
        {
          expectedRevision: cohort.revision,
          schemaVersion: 1,
          invitedAddress: email,
          intendedRole: "participant",
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
        },
        201,
      )
    ).data;
    await call(
      `/api/cohorts/${cohort.id}/invitations/${invite.invitation.id}/accept`,
      memberToken,
      "POST",
      { token: invite.token },
    );
    await refresh();
  }
  if (cohort.lifecycle !== "active") {
    await call(path, hostToken, "PATCH", {
      schemaVersion: 1,
      expectedRevision: cohort.revision,
      lifecycle: "active",
    });
    await refresh();
  }
  if (cohort.visibility !== "public-summary") {
    await call(path, hostToken, "PATCH", {
      schemaVersion: 1,
      expectedRevision: cohort.revision,
      visibility: "public-summary",
      slug: "builders-tuesday-local",
    });
    await refresh();
  }
  const detail = (await call(path, hostToken)).data;
  let meeting = detail.meetings.find(
    (item: { status: string }) => item.status === "scheduled",
  );
  if (!meeting) {
    meeting = (
      await call(
        path + "/meetings",
        hostToken,
        "POST",
        {
          schemaVersion: 1,
          expectedRevision: cohort.revision,
          title: "Show your work · first session",
          startsAt: "2026-10-13T22:00:00Z",
          endsAt: "2026-10-13T23:30:00Z",
          provider: "in-person",
          meetingUrl: null,
          location: "Private location instructions",
          agenda: "PRIVATE PREPARATION DETAILS",
        },
        201,
      )
    ).data;
    await refresh();
  }
  await call(path, hostToken, "PATCH", {
    schemaVersion: 1,
    expectedRevision: cohort.revision,
    convenerOrganizationId: "organization:integration-review",
  });
  await refresh();
  await call(path + `/meetings/${meeting.id}`, hostToken, "PATCH", {
    schemaVersion: 1,
    expectedRevision: cohort.revision,
    startsAt: "2026-10-13T22:00:00Z",
    endsAt: "2026-10-13T23:30:00Z",
  });
  await refresh();
  await call(path + "/sessions", hostToken, "POST", {
    meetingId: meeting.id,
    description: "Bring your current work and a bottleneck.",
    registrationUrl: `http://localhost:3010/cohorts/${cohort.slug}`,
    spaceId: null,
    spaceRequestId: null,
  });
  await call(
    path + "/sessions",
    memberToken,
    "POST",
    {
      meetingId: meeting.id,
      description: "Not permitted",
      registrationUrl: "https://example.com",
      spaceId: null,
      spaceRequestId: null,
    },
    404,
  );
  const id = "12794e2b-f94f-46b2-9cdb-04a7a9c6354d";
  await call(
    path + "/work",
    memberToken,
    "POST",
    {
      id,
      title: "Which customer should I speak to next?",
      authorName: "Alex · local test participant",
      body: "I have a working prototype. I need help choosing the first five interviews.",
      kind: "ask",
      url: null,
      meetingId: meeting.id,
    },
    201,
  );
  const work = await call(path + "/work", hostToken);
  assert.equal(
    work.data.find((item: { id: string }) => item.id === id).canWithdraw,
    false,
  );
  assert(!JSON.stringify(work).includes(member.uid));
  await call(path + "/work", null, "GET", undefined, 401);
  const published = await call("/api/cohorts/sessions", null);
  assert(
    published.data.some((item: { id: string }) => item.id.includes(cohort.id)),
  );
  assert(!JSON.stringify(published).includes("PRIVATE PREPARATION DETAILS"));
  assert(!JSON.stringify(published).includes("Private location instructions"));
  const sessionEvent = published.data.find((item: { id: string }) =>
    item.id.includes(cohort.id),
  );
  const inspector = await call(
    `/api/map/objects/${encodeURIComponent(`event:${sessionEvent.id}`)}`,
    null,
  );
  assert(
    JSON.stringify(inspector).includes(meeting.title),
    "Published session should resolve through the Map inspector",
  );
  const calendarResponse = await fetch(origin + "/events/calendar.ics");
  assert.equal(calendarResponse.status, 200);
  const calendar = (await calendarResponse.text()).replace(/\r\n /g, "");
  assert(
    calendar.includes(sessionEvent.id),
    "Published session belongs in the calendar feed",
  );
  assert(
    calendar.includes("DTSTART;TZID=America/New_York:20261013T180000"),
    "Calendar uses Buffalo-local session time",
  );
  assert(!calendar.includes("PRIVATE PREPARATION DETAILS"));
  const requesterEmail = "cohort-requester@buffaloprojects.test";
  await auth
    .getUserByEmail(requesterEmail)
    .catch(() =>
      auth.createUser({ email: requesterEmail, password, emailVerified: true }),
    );
  const requesterToken = await token(requesterEmail, password);
  await call(path + "/requests", requesterToken, "POST", {
    name: "Taylor (local request)",
    question: "I want to move my first prototype forward.",
  });
  await call(path + "/requests", requesterToken, "GET", undefined, 404);
  const ownRequest = await call(path + "/requests?mine=1", requesterToken);
  assert.equal(ownRequest.data.name, "Taylor (local request)");
  const hostRequests = await call(path + "/requests", hostToken);
  assert(
    hostRequests.data.some(
      (item: { email: string }) => item.email === requesterEmail,
    ),
  );
  await call(path + "/requests", requesterToken, "DELETE");
  assert.equal(
    (await call(path + "/requests?mine=1", requesterToken)).data,
    null,
  );
  const exported = await call(path + "/export", hostToken);
  assert(
    exported.data.sharedWork.some((item: { id: string }) => item.id === id),
  );
  const builderRef = db.doc(`builders/${DESIGN_UID}`);
  if (!(await builderRef.get()).exists)
    await builderRef.create({
      uid: DESIGN_UID,
      name: "Jacob (local design sandbox)",
      handle: "cohort-design-jacob",
      email: DESIGN_EMAIL,
      oneLiner: "Local cohort integration",
      role: "builder",
      mode: "solo",
      track: "explorer",
      currentWeek: 1,
      privacy: "private",
      showInDirectory: false,
      logVisible: false,
      onboardingCompleted: true,
      createdAt: new Date(),
      lastActiveAt: new Date(),
    });
  const projects = await call("/api/builder/projects", hostToken);
  let project = projects.projects.find(
    (item: { title: string }) => item.title === "Cohort integration project",
  );
  if (!project)
    project = (
      await call(
        "/api/builder/projects",
        hostToken,
        "POST",
        {
          title: "Cohort integration project",
          description: "A private project for local workflow verification.",
          stage: "idea",
          builderRole: "Founder",
          category: "software",
          privacy: "private",
        },
        201,
      )
    ).project;
  const entry = await call(
    "/api/builder/work-entries",
    hostToken,
    "POST",
    {
      title: "Interview five potential customers",
      projectId: project.id,
      annotation: "The cohort helped narrow the next step.",
      visibility: "private",
      operationId: `cohort-test:${cohort.id}`,
    },
    201,
  );
  assert(
    entry.entry || entry.workEntry || entry.id,
    "Expected private work entry receipt",
  );
  console.log(
    JSON.stringify(
      {
        verified: [
          "membership invitation and acceptance",
          "active cohort publication",
          "physical session",
          "public session projection",
          "member cannot publish sessions",
          "selected work is private",
          "private project continuity",
          "organization association",
          "Map inspector and calendar publication",
          "private join requests and withdrawal",
          "shared-work export",
        ],
        cohortId: cohort.id,
        publicPath: `/cohorts/${cohort.slug}`,
        projectId: project.id,
      },
      null,
      2,
    ),
  );
} finally {
  await deleteApp(app);
}
