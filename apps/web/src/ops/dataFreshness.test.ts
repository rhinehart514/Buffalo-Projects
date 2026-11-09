// @vitest-environment node
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

import {
  checkDataFreshness,
  freshnessAlertText,
  sendFreshnessAlert,
  type FreshnessDependencies,
  type SnapshotAge,
} from "./dataFreshness";

import * as emailTransport from "@/services/emailTransport";

const transporter = emailTransport.createSmtpTransport({});
beforeEach(() => {
  vi.spyOn(emailTransport, "createSmtpTransport").mockReturnValue(transporter);
});

const now = new Date("2026-10-16T15:00:00Z");

function deps(
  overrides: Partial<FreshnessDependencies> = {},
): FreshnessDependencies {
  return {
    now,
    snapshots: [
      { name: "jobs", generatedAt: "2026-10-16T11:30:00Z" },
      { name: "events", generatedAt: "2026-10-16T11:35:00Z" },
    ],
    lastAlertAt: vi.fn(async () => null),
    sendAlert: vi.fn(async () => undefined),
    recordAlert: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe("checkDataFreshness", () => {
  it("does nothing while both snapshots are fresh", async () => {
    const d = deps();
    const result = await checkDataFreshness(d);
    expect(result).toMatchObject({ stale: false, alert: "not-needed" });
    expect(d.sendAlert).not.toHaveBeenCalled();
  });

  it("alerts once when a snapshot is older than 36 hours", async () => {
    const d = deps({
      snapshots: [
        { name: "jobs", generatedAt: "2026-10-14T15:30:53Z" },
        { name: "events", generatedAt: "2026-10-16T11:35:00Z" },
      ],
    });
    const result = await checkDataFreshness(d);
    expect(result.alert).toBe("sent");
    expect(d.recordAlert).toHaveBeenCalledWith(now);
    expect(d.sendAlert).toHaveBeenCalledWith([
      expect.objectContaining({ name: "jobs", stale: true }),
    ]);
  });

  it("stays quiet when an alert went out within the quiet period", async () => {
    const d = deps({
      snapshots: [{ name: "jobs", generatedAt: "2026-10-10T00:00:00Z" }],
      lastAlertAt: vi.fn(async () => new Date("2026-10-16T01:00:00Z")),
    });
    const result = await checkDataFreshness(d);
    expect(result.alert).toBe("already-sent");
    expect(d.sendAlert).not.toHaveBeenCalled();
  });

  it("treats an unreadable timestamp as stale", async () => {
    const d = deps({ snapshots: [{ name: "events", generatedAt: "unknown" }] });
    expect((await checkDataFreshness(d)).stale).toBe(true);
  });

  it("tells the maintainer how to restart the refresh", () => {
    const text = freshnessAlertText([
      {
        name: "jobs",
        generatedAt: "2026-10-14T15:30:53Z",
        ageHours: 47.5,
        stale: true,
        publishedGeneratedAt: null,
      },
    ]);
    expect(text).toContain("47 hours ago");
    expect(text).toContain("com.buffaloprojects.refresh");
  });
});

describe("a refresh that published but never deployed", () => {
  it("records the newer store version and points the alert at the deploy", async () => {
    const d = deps({
      snapshots: [{ name: "jobs", generatedAt: "2026-10-12T11:30:00Z" }],
      published: { jobs: "2026-10-16T11:30:00.000Z" },
    });
    const result = await checkDataFreshness(d);
    const jobs = result.snapshots.find((snapshot) => snapshot.name === "jobs");
    expect(jobs?.stale).toBe(true);
    expect(jobs?.publishedGeneratedAt).toBe("2026-10-16T11:30:00.000Z");
    const text = freshnessAlertText(result.snapshots.filter((s) => s.stale));
    expect(text).toContain("production isn't deploying it");
    expect(text).toContain("vercel inspect");
    expect(text).not.toContain("launchctl");
  });

  it("ignores a store version that is not newer than what is served", async () => {
    const d = deps({ published: { jobs: "2000-01-01T00:00:00.000Z" } });
    const result = await checkDataFreshness(d);
    expect(
      result.snapshots.every((snapshot) => !snapshot.publishedGeneratedAt),
    ).toBe(true);
  });
});

describe("sendFreshnessAlert", () => {
  const stale: SnapshotAge[] = [
    {
      name: "jobs",
      generatedAt: "2026-10-14T15:30:53Z",
      ageHours: 47.5,
      stale: true,
      publishedGeneratedAt: null,
    },
  ];

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function resendFetch() {
    const fetcher = vi.fn(
      async (_url: string | URL | Request, _init?: RequestInit) =>
        new Response("{}", { status: 200 }),
    );
    vi.stubGlobal("fetch", fetcher);
    return fetcher;
  }

  it("sends through Resend when RESEND_API_KEY is set, even with SMTP configured", async () => {
    const fetcher = resendFetch();
    const sendMail = vi.spyOn(transporter, "sendMail");

    await sendFreshnessAlert(stale, {
      ADMIN_EMAILS: "a@example.org",
      RESEND_API_KEY: "re_test",
      SMTP_USER: "smtp-user",
      SMTP_PASS: "smtp-pass",
    });

    expect(sendMail).not.toHaveBeenCalled();
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      to: ["a@example.org"],
      subject: "Buffalo Projects data is stale",
    });
  });

  it("falls back to SMTP without a Resend key", async () => {
    const fetcher = resendFetch();
    const sendMail = vi
      .spyOn(transporter, "sendMail")
      .mockResolvedValue({ rejected: [] });

    await sendFreshnessAlert(stale, {
      ADMIN_EMAILS: "a@example.org",
      SMTP_USER: "smtp-user",
      SMTP_PASS: "smtp-pass",
    });

    expect(fetcher).not.toHaveBeenCalled();
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "a@example.org",
        subject: "Buffalo Projects data is stale",
      }),
    );
  });

  it("skips without admins and fails loudly without a provider", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetcher = resendFetch();

    await sendFreshnessAlert(stale, { RESEND_API_KEY: "re_test" });
    expect(fetcher).not.toHaveBeenCalled();
    await expect(
      sendFreshnessAlert(stale, { ADMIN_EMAILS: "a@example.org" }),
    ).rejects.toThrow("no mail provider");
  });
});
