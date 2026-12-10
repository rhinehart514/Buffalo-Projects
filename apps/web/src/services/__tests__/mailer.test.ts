import { isRedactedPlaceholder, mailProvider } from "../mailConfig";
import { describe, expect, it, vi } from "vitest";

import { configuredMailer, DuplicateSendError, resendMailer } from "../mailer";

const email = {
  to: "reader@example.com",
  subject: "Subject",
  text: "Text",
  html: "<p>Text</p>",
  headers: { "List-Unsubscribe": "<https://example.com/u>" },
};

describe("mailProvider", () => {
  it("prefers Resend whenever its key is set, then SMTP, then nothing", () => {
    expect(
      mailProvider({ RESEND_API_KEY: "re_1", SMTP_USER: "u", SMTP_PASS: "p" }),
    ).toBe("resend");
    expect(mailProvider({ SMTP_USER: "u", SMTP_PASS: "p" })).toBe("smtp");
    expect(mailProvider({ SMTP_USER: "u" })).toBeNull();
    expect(mailProvider({ RESEND_API_KEY: " " })).toBeNull();
  });

  it("ignores redacted settings for the unused provider", () => {
    expect(
      mailProvider({ RESEND_API_KEY: "re_test", SMTP_PASS: "[SENSITIVE]" }),
    ).toBe("resend");
  });

  it("has no mailer without a provider", async () => {
    await expect(configuredMailer({})).resolves.toBeNull();
  });

  it("turns mail off when a value is a redacted placeholder", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const pulled = {
      SMTP_HOST: '"[SENSITIVE]"',
      SMTP_USER: '"[SENSITIVE]"',
      SMTP_PASS: '"[SENSITIVE]"',
    };
    expect(mailProvider(pulled)).toBeNull();
    await expect(configuredMailer(pulled)).resolves.toBeNull();
    expect(mailProvider({ RESEND_API_KEY: "[SENSITIVE]" })).toBeNull();
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("SMTP_HOST, SMTP_USER, SMTP_PASS"),
    );
    error.mockRestore();
  });
});

describe("isRedactedPlaceholder", () => {
  it("matches masked values and leaves real ones alone", () => {
    expect(isRedactedPlaceholder("[SENSITIVE]")).toBe(true);
    expect(isRedactedPlaceholder(' "[SENSITIVE]" ')).toBe(true);
    expect(isRedactedPlaceholder("REDACTED")).toBe(true);
    expect(isRedactedPlaceholder("smtp.gmail.com")).toBe(false);
    expect(isRedactedPlaceholder("hidden-valley@example.com")).toBe(false);
    expect(isRedactedPlaceholder(undefined)).toBe(false);
  });
});

describe("resendMailer", () => {
  it("posts the message and its headers to Resend's API", async () => {
    const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
    const fetcher: typeof fetch = async (url, init) => {
      calls.push({ url: String(url), init });
      return new Response("{}", { status: 200 });
    };
    await resendMailer(
      "re_key",
      "Buffalo Projects <alerts@buffaloprojects.com>",
      fetcher,
    ).send(email);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.resend.com/emails");
    expect(calls[0]?.init?.headers).toMatchObject({
      Authorization: "Bearer re_key",
    });
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({
      from: "Buffalo Projects <alerts@buffaloprojects.com>",
      to: ["reader@example.com"],
      subject: "Subject",
      text: "Text",
      html: "<p>Text</p>",
      headers: email.headers,
    });
  });

  it("sends the idempotency key and names a replayed key as a duplicate", async () => {
    const headers: unknown[] = [];
    const fetcher: typeof fetch = async (_url, init) => {
      headers.push(init?.headers);
      return headers.length === 1
        ? new Response("{}", { status: 200 })
        : new Response(JSON.stringify({ name: "invalid_idempotent_request" }), {
            status: 409,
          });
    };
    const mailer = resendMailer("k", "f", fetcher);
    const keyed = { ...email, idempotencyKey: "digest/owner/2026-12-10" };
    await mailer.send(keyed);
    await expect(mailer.send(keyed)).rejects.toBeInstanceOf(DuplicateSendError);
    expect(headers[0]).toMatchObject({
      "Idempotency-Key": "digest/owner/2026-12-10",
    });
    // Without a key a 409 is an ordinary failure.
    await expect(mailer.send(email)).rejects.toThrow("Resend returned 409");
  });

  it("keeps a send still in progress under the same key retryable", async () => {
    const fetcher: typeof fetch = async () =>
      new Response(JSON.stringify({ name: "concurrent_idempotent_requests" }), {
        status: 409,
      });
    const mailer = resendMailer("k", "f", fetcher);
    const keyed = { ...email, idempotencyKey: "digest/owner/2026-12-10" };
    await expect(mailer.send(keyed)).rejects.toThrow("Resend returned 409");
    await expect(mailer.send(keyed)).rejects.not.toBeInstanceOf(
      DuplicateSendError,
    );
  });

  it("fails the send on an error status", async () => {
    const fetcher = vi.fn(async () => new Response("{}", { status: 422 }));
    await expect(resendMailer("k", "f", fetcher).send(email)).rejects.toThrow(
      "Resend returned 422",
    );
  });
});
