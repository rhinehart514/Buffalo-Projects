// @vitest-environment node
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

import type { RefreshRunRecord } from "./refreshRunner";
import { sendRefreshAlert } from "./refreshRunnerStore";

import * as emailTransport from "@/services/emailTransport";

const transporter = emailTransport.createSmtpTransport({});
beforeEach(() => {
  vi.spyOn(emailTransport, "createSmtpTransport").mockReturnValue(transporter);
});

const record: RefreshRunRecord = {
  runId: "run_1",
  runner: "sandbox",
  status: "failure",
  startedAt: "2026-10-19T11:00:00Z",
};

function resendFetch() {
  const fetcher = vi.fn(
    async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response("{}", { status: 200 }),
  );
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

describe("sendRefreshAlert", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("sends through Resend when RESEND_API_KEY is set, even with SMTP configured", async () => {
    const fetcher = resendFetch();
    const sendMail = vi.spyOn(transporter, "sendMail");

    const sent = await sendRefreshAlert(record, {
      ADMIN_EMAILS: "a@example.org, b@example.org",
      RESEND_API_KEY: "re_test",
      SMTP_USER: "smtp-user",
      SMTP_PASS: "smtp-pass",
    });

    expect(sent).toBe(true);
    expect(sendMail).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      to: ["a@example.org", "b@example.org"],
      subject: "Buffalo Projects refresh failure (sandbox)",
    });
  });

  it("falls back to SMTP without a Resend key", async () => {
    const fetcher = resendFetch();
    const sendMail = vi
      .spyOn(transporter, "sendMail")
      .mockResolvedValue({ rejected: [] });

    const sent = await sendRefreshAlert(record, {
      ADMIN_EMAILS: "a@example.org",
      SMTP_USER: "smtp-user",
      SMTP_PASS: "smtp-pass",
    });

    expect(sent).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "a@example.org" }),
    );
  });

  it("reports false without admins or a provider, and on a failed send", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetcher = resendFetch();

    await expect(
      sendRefreshAlert(record, { RESEND_API_KEY: "re_test" }),
    ).resolves.toBe(false);
    await expect(
      sendRefreshAlert(record, { ADMIN_EMAILS: "a@example.org" }),
    ).resolves.toBe(false);
    expect(fetcher).not.toHaveBeenCalled();

    fetcher.mockResolvedValueOnce(new Response("{}", { status: 500 }));
    await expect(
      sendRefreshAlert(record, {
        ADMIN_EMAILS: "a@example.org",
        RESEND_API_KEY: "re_test",
      }),
    ).resolves.toBe(false);
  });
});
