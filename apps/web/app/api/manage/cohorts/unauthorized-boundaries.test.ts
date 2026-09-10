import { describe, expect, it } from "vitest";

import { GET as listCohorts, POST as createCohort } from "./route";
import {
  GET as getCohort,
  PATCH as patchCohort,
  DELETE as closeCohort,
} from "./[cohortId]/route";
import { GET as exportCohort } from "./[cohortId]/export/route";
import { POST as leaveCohort } from "./[cohortId]/leave/route";
import {
  GET as listInvitations,
  POST as createInvitation,
} from "./[cohortId]/invitations/route";
import { DELETE as revokeInvitation } from "./[cohortId]/invitations/[invitationId]/route";
import {
  GET as listMeetings,
  POST as createMeeting,
} from "./[cohortId]/meetings/route";
import { PATCH as patchMeeting } from "./[cohortId]/meetings/[meetingId]/route";
import {
  GET as getRoster,
  POST as createParticipant,
} from "./[cohortId]/participants/route";
import {
  PATCH as patchParticipant,
  DELETE as removeParticipant,
} from "./[cohortId]/participants/[participantId]/route";
import {
  GET as listSpaceRequests,
  POST as createSpaceRequest,
} from "./[cohortId]/space-requests/route";
import { DELETE as cancelSpaceRequest } from "./[cohortId]/space-requests/[requestId]/route";

import {
  GET as listWork,
  POST as shareWork,
  DELETE as withdrawWork,
} from "./[cohortId]/work/route";
import {
  GET as listPublications,
  POST as publishSession,
  DELETE as withdrawSession,
} from "./[cohortId]/sessions/route";
import {
  GET as listJoinRequests,
  POST as requestToJoin,
  DELETE as withdrawJoinRequest,
} from "./[cohortId]/requests/route";

const context = {
  params: Promise.resolve({
    cohortId: "cohort-1",
    invitationId: "invitation-1",
    meetingId: "meeting-1",
    participantId: "participant-1",
    requestId: "request-1",
  }),
};

function request(method: string): Request {
  return new Request("https://buffaloprojects.com/api/manage/cohorts", {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : "{}",
  });
}

async function expectUnauthorized(result: Promise<Response>): Promise<void> {
  const response = await result;
  expect(response.status).toBe(401);
  await expect(response.json()).resolves.toEqual({
    ok: false,
    error: "Authentication required",
  });
}

describe("Cohort management authentication boundary", () => {
  it("rejects every private management operation without a bearer subject", async () => {
    await expectUnauthorized(listWork(request("GET"), context));
    await expectUnauthorized(shareWork(request("POST"), context));
    await expectUnauthorized(withdrawWork(request("DELETE"), context));
    await expectUnauthorized(listPublications(request("GET"), context));
    await expectUnauthorized(publishSession(request("POST"), context));
    await expectUnauthorized(withdrawSession(request("DELETE"), context));
    await expectUnauthorized(listJoinRequests(request("GET"), context));
    await expectUnauthorized(requestToJoin(request("POST"), context));
    await expectUnauthorized(withdrawJoinRequest(request("DELETE"), context));
    await expectUnauthorized(listCohorts(request("GET")));
    await expectUnauthorized(createCohort(request("POST")));
    await expectUnauthorized(getCohort(request("GET"), context));
    await expectUnauthorized(patchCohort(request("PATCH"), context));
    await expectUnauthorized(closeCohort(request("DELETE"), context));
    await expectUnauthorized(exportCohort(request("GET"), context));
    await expectUnauthorized(leaveCohort(request("POST"), context));
    await expectUnauthorized(listInvitations(request("GET"), context));
    await expectUnauthorized(createInvitation(request("POST"), context));
    await expectUnauthorized(revokeInvitation(request("DELETE"), context));
    await expectUnauthorized(listMeetings(request("GET"), context));
    await expectUnauthorized(createMeeting(request("POST"), context));
    await expectUnauthorized(patchMeeting(request("PATCH"), context));
    await expectUnauthorized(getRoster(request("GET"), context));
    await expectUnauthorized(createParticipant(request("POST"), context));
    await expectUnauthorized(patchParticipant(request("PATCH"), context));
    await expectUnauthorized(removeParticipant(request("DELETE"), context));
    await expectUnauthorized(listSpaceRequests(request("GET"), context));
    await expectUnauthorized(createSpaceRequest(request("POST"), context));
    await expectUnauthorized(cancelSpaceRequest(request("DELETE"), context));
  });
});
