import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { sendCohortInterestVerification } from "../interestEmail";
import { verifyCohortInterestConfirmationToken } from "../interestConfirmationToken";
import { verifyCohortInterestRemovalToken } from "../interestToken";

const outgoingSchema = z.object({
  to: z.array(z.string()),
  subject: z.string(),
  html: z.string(),
  text: z.string(),
});

describe("cohort interest notification service", () => {
  const deliveries: z.infer<typeof outgoingSchema>[] = [];
  let deliveryStatus = 200;

  beforeEach(() => {
    deliveries.length = 0;
    deliveryStatus = 200;
    vi.stubEnv("RESEND_API_KEY", "fixture-resend-key");
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASS", "");
    vi.stubEnv("COHORT_INTEREST_SECRET", "fixture-signing-secret");
    vi.stubEnv("UNSUBSCRIBE_SECRET", "");
    vi.stubEnv("SESSION_SECRET", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://buffaloprojects.com");
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (url !== "https://api.resend.com/emails") {
        throw new Error(`Unexpected network request: ${url}`);
      }
      deliveries.push(outgoingSchema.parse(JSON.parse(String(init.body))));
      return new Response("{}", { status: deliveryStatus });
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("delivers a real signed mailbox-confirmation link and explains that registration is pending", async () => {
    await expect(
      sendCohortInterestVerification({
        id: "ci_1",
        email: "builder@example.com",
      }),
    ).resolves.toEqual({ sent: true });

    expect(deliveries).toHaveLength(1);
    const delivered = deliveries[0]!;
    expect(delivered.to).toEqual(["builder@example.com"]);
    expect(delivered.subject).toBe("Confirm your interest — Buffalo Projects");
    const link = delivered.text.match(
      /https:\/\/buffaloprojects\.com\/api\/cohort-interest\/confirm\/([A-Za-z0-9_-]+)/,
    );
    expect(link).not.toBeNull();
    expect(verifyCohortInterestConfirmationToken(link![1]!)).toEqual({
      valid: true,
      interestId: "ci_1",
    });
    expect(verifyCohortInterestRemovalToken(link![1]!)).toMatchObject({
      valid: false,
    });
    expect(delivered.html).toContain(link![0]!);
    expect(delivered.text).toContain("before Buffalo Projects registers");
    expect(delivered.text).not.toContain("Your interest is registered.");
    expect(link![0]).not.toContain("builder@example.com");
  });

  it("returns delivery failure without rejecting the saved registration", async () => {
    deliveryStatus = 503;
    await expect(
      sendCohortInterestVerification({
        id: "ci_1",
        email: "builder@example.com",
      }),
    ).resolves.toEqual({ sent: false, error: "Resend returned 503" });
    expect(deliveries).toHaveLength(1);
  });

  it("skips delivery when no provider is configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    await expect(
      sendCohortInterestVerification({
        id: "ci_1",
        email: "builder@example.com",
      }),
    ).resolves.toEqual({ sent: false, error: "mail_not_configured" });
    expect(deliveries).toEqual([]);
  });

  it("does not send an unsigned confirmation when signing is unavailable", async () => {
    vi.stubEnv("COHORT_INTEREST_SECRET", "");
    await expect(
      sendCohortInterestVerification({
        id: "ci_1",
        email: "builder@example.com",
      }),
    ).resolves.toEqual({ sent: false, error: "signing_not_configured" });
    expect(deliveries).toEqual([]);
  });
});
