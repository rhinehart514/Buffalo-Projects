import { describe, expect, it } from "vitest";

import { accountDeletionPreview } from "@/account/deletionPreview";
import {
  type AccountDeletionPreview,
  deletionPreviewWords,
} from "@/account/deletionPreviewContract";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const joinedAt = "2026-12-01T00:00:00.000Z";

function seeded() {
  const fixture = createFirestoreFixture();
  const { seed } = fixture;
  seed("projectRecords/alone", { memberIds: ["me"] });
  seed("projectRecords/alone-2", { memberIds: ["me"] });
  seed("projectRecords/shared", { memberIds: ["me", "them"] });
  seed("projectRecords/theirs", { memberIds: ["them"] });
  seed("recordAgentKeys/k1", { holderId: "me" });
  seed("recordAgentKeys/k2", { holderId: "me", revokedAt: joinedAt });
  seed("recordAgentKeys/k3", { holderId: "them" });
  seed("builders/me/savedOpportunities/event:a", { id: "event:a" });
  seed("builders/me/savedOpportunities/event:b", { id: "event:b" });
  seed("builders/them/savedOpportunities/event:c", { id: "event:c" });
  seed("builders/me/savedSearches/s1", { query: "design" });
  seed("builders/me/applications/a1", { jobId: "job:a" });
  seed("recordAgentCalls/me/calls/c1", { tool: "buffalo.now" });
  seed("recordAgentCalls/me/calls/c2", { tool: "buffalo.now" });
  seed("recordAgentCalls/them/calls/c3", { tool: "buffalo.now" });
  for (let night = 1; night <= 7; night += 1) {
    seed(`presenceMarks/n${night}`, { uid: "me" });
  }
  seed("presenceMarks/theirs", { uid: "them" });
  for (let done = 1; done <= 25; done += 1) {
    seed(`recordDelivered/d${done}`, { holderId: "me" });
  }
  seed("recordPhotos/ph1", { projectId: "shared", addedBy: "me" });
  seed("recordPhotos/ph2", { projectId: "shared", addedBy: "them" });
  seed("interests/i1", { uid: "me" });
  seed("interests/i2", { uid: "them" });
  seed("teamMembers/t1_me", {
    teamId: "t1",
    uid: "me",
    role: "owner",
    joinedAt,
  });
  seed("teamMembers/t2_me", {
    teamId: "t2",
    uid: "me",
    role: "member",
    joinedAt,
  });
  seed("teamMembers/t2_them", {
    teamId: "t2",
    uid: "them",
    role: "owner",
    joinedAt,
  });
  seed("organizationClaimRequestsV1/c1", {
    claimantSubjectId: "me",
    status: "pending",
  });
  seed("organizationClaimRequestsV1/c2", {
    claimantSubjectId: "me",
    status: "rejected",
  });
  seed("organizationClaimRequestsV1/c3", {
    claimantSubjectId: "them",
    status: "pending",
  });
  seed("recordShareLinks/l1", { ownerUid: "me", projectId: "shared" });
  seed("recordShareLinks/l2", { ownerUid: "them", projectId: "theirs" });
  seed("recordOrders/o1", { ownerUid: "me", projectId: "shared" });
  seed("recordOrders/o2", { ownerUid: "them", projectId: "theirs" });
  seed("recordScoutAnswers/a1", { uid: "me", projectId: "shared" });
  seed("recordScoutAnswers/a2", { uid: "them", projectId: "theirs" });
  seed("cohortInterest/ci_me", { email: "me@example.org", status: "active" });
  seed("cohortInterest/ci_gone", { status: "unsubscribed" });
  seed("alertEmailSubscriptions/a1", {
    email: "me@example.org",
    status: "pending",
  });
  seed("alertEmailSubscriptions/a2", {
    email: "them@example.org",
    status: "active",
  });
  seed("emailDoorRequests/d1", { email: "me@example.org" });
  seed("emailDoorRequests/d2", { email: "them@example.org" });
  return fixture.db;
}

describe("accountDeletionPreview", () => {
  it("counts only the asking account's records, by the rules deletion follows", async () => {
    await expect(
      accountDeletionPreview(seeded(), "me", "Me@Example.org"),
    ).resolves.toEqual({
      projectsDeleted: 2,
      projectsLeft: 1,
      agentKeys: 1,
      savedItems: 2,
      savedSearches: 1,
      applications: 1,
      agentCalls: 2,
      nights: 7,
      finishedHandoffs: 25,
      photos: 1,
      follows: 1,
      teamsDeleted: 1,
      teamsLeft: 1,
      organizationRequests: 2,
      shareLinks: 1,
      orders: 1,
      scoutAnswers: 1,
      emailSignups: 2,
      signInLinks: 1,
    });
  });

  it("counts nothing for an account with no records", async () => {
    await expect(accountDeletionPreview(seeded(), "nobody")).resolves.toEqual({
      projectsDeleted: 0,
      projectsLeft: 0,
      agentKeys: 0,
      savedItems: 0,
      savedSearches: 0,
      applications: 0,
      agentCalls: 0,
      nights: 0,
      finishedHandoffs: 0,
      photos: 0,
      follows: 0,
      teamsDeleted: 0,
      teamsLeft: 0,
      organizationRequests: 0,
      shareLinks: 0,
      orders: 0,
      scoutAnswers: 0,
      emailSignups: 0,
      signInLinks: 0,
    });
  });
});

describe("deletionPreviewWords", () => {
  const none: AccountDeletionPreview = {
    projectsDeleted: 0,
    projectsLeft: 0,
    agentKeys: 0,
    savedItems: 0,
    savedSearches: 0,
    applications: 0,
    agentCalls: 0,
    nights: 0,
    finishedHandoffs: 0,
    photos: 0,
    follows: 0,
    teamsDeleted: 0,
    teamsLeft: 0,
    organizationRequests: 0,
    shareLinks: 0,
    orders: 0,
    scoutAnswers: 0,
    emailSignups: 0,
    signInLinks: 0,
  };

  it("names each count and repeats the projects in the confirm", () => {
    expect(
      deletionPreviewWords({
        ...none,
        projectsDeleted: 3,
        savedItems: 5,
        agentKeys: 2,
        projectsLeft: 1,
      }),
    ).toEqual({
      deleted: "3 projects, 5 saved items and your profile",
      keys: "2 agent keys stop working.",
      left: "You leave 1 shared project; they stay with the people still on them.",
      confirm: "I understand my 3 projects will be deleted",
    });
  });

  it("names the requests, links and sign-ups that go with the account", () => {
    expect(
      deletionPreviewWords({
        ...none,
        organizationRequests: 1,
        photos: 3,
        shareLinks: 2,
        orders: 0,
        scoutAnswers: 0,
        emailSignups: 1,
        signInLinks: 1,
      }).deleted,
    ).toBe(
      "3 photos, 1 organization request, 2 share links, 1 email sign-up, 1 unused sign-in link and your profile",
    );
  });

  it("says only the profile when there is nothing else", () => {
    expect(deletionPreviewWords(none)).toEqual({
      deleted: "your profile",
      keys: null,
      left: null,
      confirm: "I understand my profile will be deleted",
    });
  });
});
