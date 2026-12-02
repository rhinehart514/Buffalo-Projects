import { describe, expect, it } from "vitest";

import {
  acceptedLanding,
  acceptedSaying,
  answerInvite,
  inviteDoorHref,
} from "../answer";

describe("accepting a Project invite", () => {
  it("lands a co-owner on the project's own page, not a page that redirects again", () => {
    expect(acceptedLanding("co_owner", "project-1")).toBe(
      "/app/project/co-owned/project-1",
    );
    expect(acceptedLanding("collaborator", "project-1")).toBe("/app");
  });

  it("says the project they joined, never a team", () => {
    expect(acceptedSaying("co_owner", "Shared Project")).toBe(
      "You co-own Shared Project now.",
    );
    expect(acceptedSaying("collaborator", "Shared Project")).toBe(
      "You joined Shared Project.",
    );
    for (const kind of ["co_owner", "collaborator"] as const) {
      expect(acceptedSaying(kind, "X")).not.toMatch(/team/iu);
    }
  });

  it("sends someone signed out through /beta and back here", () => {
    expect(inviteDoorHref("tok")).toBe("/beta?redirect=%2Finvite%2Ftok");
  });

  it("makes a missing Builder in place and answers again, no detour", async () => {
    const answers = [
      Response.json({ code: "profile_required" }, { status: 409 }),
      Response.json({ success: true }),
    ];
    let sent = 0;
    let made = 0;
    const response = await answerInvite(
      async () => answers[sent++]!,
      async () => {
        made += 1;
        return true;
      },
    );
    expect(response.status).toBe(200);
    expect(sent).toBe(2);
    expect(made).toBe(1);
  });

  it("leaves any other refusal as it came", async () => {
    let made = 0;
    const response = await answerInvite(
      async () => Response.json({ code: "something_else" }, { status: 409 }),
      async () => {
        made += 1;
        return true;
      },
    );
    expect(response.status).toBe(409);
    expect(made).toBe(0);
  });

  it("keeps the refusal when the Builder can't be made", async () => {
    let sent = 0;
    const response = await answerInvite(
      async () => {
        sent += 1;
        return Response.json({ code: "profile_required" }, { status: 409 });
      },
      async () => false,
    );
    expect(response.status).toBe(409);
    expect(sent).toBe(1);
  });
});
