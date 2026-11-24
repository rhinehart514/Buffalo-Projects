import { afterEach, describe, expect, it, vi } from "vitest";

import { PROJECT_INVITE_EXPIRY_DAYS } from "@/domain/projectContract";
import { sendProjectInviteEmail } from "@/projects/inviteEmail";

const input = {
  to: "builder@example.test",
  inviteId: "invite",
  inviteUrl: "https://buffaloprojects.com/invite/private-token",
  inviterName: "Builder & Friend",
  projectTitle: "Project <One>",
  kind: "co_owner" as const,
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Project invitation delivery", () => {
  it("sends nothing unless PROJECT_INVITE_EMAILS=1", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect(await sendProjectInviteEmail(input)).toBe("not_enabled");
    vi.stubEnv("PROJECT_INVITE_EMAILS", "true");
    expect(await sendProjectInviteEmail(input)).toBe("not_enabled");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("delivers through Resend without SMTP and retains the feature template", async () => {
    vi.stubEnv("PROJECT_INVITE_EMAILS", "1");
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASS", "[SENSITIVE]");
    const fetcher = vi.fn(
      async (_url: string, _init?: RequestInit) => new Response("{}"),
    );
    vi.stubGlobal("fetch", fetcher);

    expect(await sendProjectInviteEmail(input)).toBe("sent");
    const request = fetcher.mock.calls[0]!;
    expect(request[0]).toBe("https://api.resend.com/emails");
    const message = JSON.parse(String(request[1]?.body));
    expect(message.to).toEqual([input.to]);
    expect(message.text).toContain(
      `expires in ${PROJECT_INVITE_EXPIRY_DAYS} days.`,
    );
    expect(message.text).toContain("as a co-owner, with equal editing rights");
    expect(message.html).toContain("Builder &amp; Friend");
    expect(message.html).toContain("Project &lt;One&gt;");
  });

  it("reports missing configuration without attempting a delivery", async () => {
    vi.stubEnv("PROJECT_INVITE_EMAILS", "1");
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASS", "");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect(await sendProjectInviteEmail(input)).toBe("not_configured");
    expect(fetcher).not.toHaveBeenCalled();
  });
});
