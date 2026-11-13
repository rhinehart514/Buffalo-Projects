import { describe, expect, it } from "vitest";

import { rowMove, teamTitle, yourTeamName } from "./teamName";

describe("yourTeamName", () => {
  it("starts from the signed-in person's own first name", () => {
    expect(yourTeamName("Dev Builder", "dev@buffaloprojects.test")).toBe(
      "Dev’s team",
    );
  });

  it("falls back to the email, then to Your team", () => {
    expect(yourTeamName(null, "tasha.k@example.com")).toBe("Tasha’s team");
    expect(yourTeamName("  ", null)).toBe("Your team");
  });
});

describe("teamTitle", () => {
  it("says Your team until the team has a name", () => {
    expect(teamTitle("")).toBe("Your team");
    expect(teamTitle(undefined)).toBe("Your team");
    expect(teamTitle(" Moog crew ")).toBe("Moog crew");
  });
});

describe("rowMove", () => {
  it("never gives the owner a Leave", () => {
    expect(rowMove(true, "owner", "me", "me")).toBe(false);
    expect(rowMove(false, "owner", "owner", "me")).toBe(false);
  });

  it("lets an owner remove others, and a member leave only their own row", () => {
    expect(rowMove(true, "member", "pat", "me")).toBe(true);
    expect(rowMove(false, "member", "me", "me")).toBe(true);
    expect(rowMove(false, "member", "pat", "me")).toBe(false);
  });
});
