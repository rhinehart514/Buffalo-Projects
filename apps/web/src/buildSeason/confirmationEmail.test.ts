import { describe, expect, it } from "vitest";

import { renderBuildSeasonConfirmation } from "./confirmationEmail";

const links = {
  to: "maya@example.com",
  unsubscribeUrl: "https://buffaloprojects.com/api/build-season/unsubscribe/t",
  pageUrl: "https://buffaloprojects.com/build-season/events",
};

describe("renderBuildSeasonConfirmation", () => {
  it("names the piece and the stage someone asked about", () => {
    const email = renderBuildSeasonConfirmation({
      ...links,
      notify: { piece: "events", when: "testing" },
    });
    expect(email.subject).toBe("You're on the list: Events that count");
    expect(email.text).toContain("when Events that count is in testing");
    expect(email.text).toContain(links.unsubscribeUrl);
  });

  it("carries one-click unsubscribe headers", () => {
    const email = renderBuildSeasonConfirmation({ ...links });
    expect(email.subject).toBe("You're on the Build Season list");
    expect(email.headers).toEqual({
      "List-Unsubscribe": `<${links.unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
  });
});
