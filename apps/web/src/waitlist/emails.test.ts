// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  ADMITTED_SUBJECT,
  JOINED_SUBJECT,
  renderAdmittedEmail,
  renderJoinedEmail,
} from "./emails";

const SITE = "https://buffaloprojects.test/";

describe("waitlist emails", () => {
  it("confirms the person is on the list, how people get in, and how to leave", () => {
    const email = renderJoinedEmail({
      site: SITE,
      leaveUrl: "https://buffaloprojects.test/beta/leave/x.y",
    });
    expect(email.subject).toBe("You're on the Buffalo Projects list");
    expect(email.subject).toBe(JOINED_SUBJECT);
    expect(email.text).toContain("You're on the list");
    expect(email.text).toContain("a few at a time");
    expect(email.text).toContain("signed up earlier go first");
    expect(email.text).toContain("https://buffaloprojects.test/beta\n");
    expect(email.text).toContain("https://buffaloprojects.test/jobs\n");
    expect(email.text).toContain("https://buffaloprojects.test/beta/leave/x.y");
    expect(email.text).not.toMatch(/place|#\d|number \d/iu);
    expect(email.html).toContain(
      'href="https://buffaloprojects.test/beta/leave/x.y"',
    );
  });

  it("lets the person in with one link and the next step that fits", () => {
    const fresh = renderAdmittedEmail({ site: SITE, hasProject: false });
    expect(fresh.subject).toBe("You're in: Buffalo Projects profiles");
    expect(fresh.subject).toBe(ADMITTED_SUBJECT);
    expect(fresh.text).toContain("put a project on your profile");
    expect(fresh.text).toContain("https://buffaloprojects.test/app");
    expect(fresh.html.match(/href="/gu)).toHaveLength(1);

    const withProject = renderAdmittedEmail({ site: SITE, hasProject: true });
    expect(withProject.text).toContain("publish the project on your profile");
  });

  it("writes plain sentences, with no em dashes", () => {
    for (const email of [
      renderJoinedEmail({ site: SITE, leaveUrl: "https://x.test/l" }),
      renderAdmittedEmail({ site: SITE, hasProject: false }),
    ]) {
      expect(`${email.subject}${email.text}`).not.toContain("—");
    }
  });
});
