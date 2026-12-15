import { describe, expect, it } from "vitest";

import { accountDeletionPreview } from "@/builders/deletionPreview";
import {
  type AccountDeletionPreview,
  deletionPreviewWords,
} from "@/builders/deletionPreviewContract";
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
  return fixture.db;
}

describe("accountDeletionPreview", () => {
  it("counts only the asking account's records, by the rules deletion follows", async () => {
    await expect(accountDeletionPreview(seeded(), "me")).resolves.toEqual({
      projectsDeleted: 2,
      projectsLeft: 1,
      agentKeys: 1,
      savedItems: 2,
      savedSearches: 1,
      follows: 1,
      teamsDeleted: 1,
      teamsLeft: 1,
    });
  });

  it("counts nothing for an account with no records", async () => {
    await expect(accountDeletionPreview(seeded(), "nobody")).resolves.toEqual({
      projectsDeleted: 0,
      projectsLeft: 0,
      agentKeys: 0,
      savedItems: 0,
      savedSearches: 0,
      follows: 0,
      teamsDeleted: 0,
      teamsLeft: 0,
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
    follows: 0,
    teamsDeleted: 0,
    teamsLeft: 0,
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

  it("says only the profile when there is nothing else", () => {
    expect(deletionPreviewWords(none)).toEqual({
      deleted: "your profile",
      keys: null,
      left: null,
      confirm: "I understand my profile will be deleted",
    });
  });
});
