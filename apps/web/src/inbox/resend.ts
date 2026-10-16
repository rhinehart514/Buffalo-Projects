import { z } from "zod";

/**
 * Resend Inbound. The `email.received` webhook carries metadata only; the
 * body comes from the Received Emails API. Attachments (flyers, PDFs) are
 * counted but not read in this step.
 */
export const RESEND_API_BASE = "https://api.resend.com";

export const ReceivedWebhookSchema = z.object({
  type: z.string(),
  created_at: z.string().optional(),
  data: z
    .object({
      email_id: z.string().min(1),
      from: z.string().optional(),
      to: z.array(z.string()).default([]),
      received_for: z.array(z.string()).default([]),
      message_id: z.string().nullish(),
      subject: z.string().nullish(),
      attachments: z.array(z.object({ id: z.string() })).default([]),
    })
    .optional(),
});

export const ReceivedEmailSchema = z.object({
  id: z.string().min(1),
  from: z.string().nullish(),
  subject: z.string().nullish(),
  html: z.string().nullish(),
  text: z.string().nullish(),
  message_id: z.string().nullish(),
  authentication: z
    .object({
      spf: z.string().nullish(),
      dkim: z.string().nullish(),
      dmarc: z.string().nullish(),
    })
    .nullish(),
  attachments: z.array(z.object({ id: z.string() })).default([]),
});

export type ReceivedEmail = z.infer<typeof ReceivedEmailSchema>;

export type ReceivedEmailFetcher = (emailId: string) => Promise<ReceivedEmail>;

const TIMEOUT_MS = 10_000;

export function resendReceivedEmailFetcher(
  apiKey: string,
  fetcher: typeof fetch = fetch,
): ReceivedEmailFetcher {
  return async (emailId) => {
    const response = await fetcher(
      `${RESEND_API_BASE}/emails/receiving/${encodeURIComponent(emailId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      },
    );
    if (!response.ok) {
      throw new Error(
        `Resend returned ${response.status} for a received email`,
      );
    }
    return ReceivedEmailSchema.parse(await response.json());
  };
}
