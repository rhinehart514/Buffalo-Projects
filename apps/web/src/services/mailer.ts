import { z } from "zod";

import { resendApiKey, resendFromAddress, mailProvider } from "./mailConfig";

/**
 * The one server-side mail transport. Every sender (alert digests, refresh and
 * freshness alerts, invitations, confirmations) goes through
 * `configuredMailer()`: Resend's HTTP API when RESEND_API_KEY is set, the
 * nodemailer SMTP transport (`SMTP_*`) as the fallback.
 */
export interface OutgoingEmail {
  to: string | readonly string[];
  subject: string;
  text: string;
  html?: string;
  headers?: Record<string, string>;
  /**
   * The same key never mails twice: Resend replays the first send for 24 hours
   * (`Idempotency-Key`), and Resend's SMTP relay reads `Resend-Idempotency-Key`.
   * At most 256 characters.
   */
  idempotencyKey?: string;
}

/**
 * Resend already accepted a send with this idempotency key and a different
 * body (`invalid_idempotent_request`): the recipient has it. A send still in
 * progress under the key (`concurrent_idempotent_requests`) is not this: it may
 * yet fail, so it stays an ordinary, retryable failure.
 */
export class DuplicateSendError extends Error {
  constructor() {
    super("Already sent under this idempotency key");
    this.name = "DuplicateSendError";
  }
}

/** The one thing a sender needs from a mail provider; tests pass a fake. */
export interface Mailer {
  send(email: OutgoingEmail): Promise<void>;
}

/** RFC 8058 one-click unsubscribe: mail clients POST to the link. */
export function oneClickUnsubscribeHeaders(unsubscribe: string) {
  return {
    "List-Unsubscribe": `<${unsubscribe}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

type Env = Readonly<Record<string, string | undefined>>;

const RESEND_EMAILS_URL = "https://api.resend.com/emails";
const SEND_TIMEOUT_MS = 10_000;

function recipients(to: OutgoingEmail["to"]): string[] {
  return [to].flat();
}

/** Mail through the shared nodemailer transport (`SMTP_*`). */
export async function smtpMailer(env: Env = process.env): Promise<Mailer> {
  const configuration = Object.freeze({ ...env });
  const { createSmtpTransport, smtpFromAddress } =
    await import("@/services/emailTransport");
  const transporter = createSmtpTransport(configuration);
  const SMTP_FROM = smtpFromAddress(configuration);
  return {
    async send({ idempotencyKey, ...email }) {
      const delivery = await transporter.sendMail({
        from: SMTP_FROM,
        ...email,
        headers: idempotencyKey
          ? { ...email.headers, "Resend-Idempotency-Key": idempotencyKey }
          : email.headers,
        to: recipients(email.to).join(", "),
      });
      if (delivery?.rejected?.length) {
        throw new Error("Recipient rejected");
      }
    },
  };
}

function resendHeaders(apiKey: string, idempotencyKey: string | undefined) {
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
  return idempotencyKey
    ? { ...headers, "Idempotency-Key": idempotencyKey }
    : headers;
}

const resendError = z.object({ name: z.string() });

async function resendErrorName(
  response: Response,
): Promise<string | undefined> {
  const parsed = resendError.safeParse(await response.json().catch(() => null));
  return parsed.success ? parsed.data.name : undefined;
}

/**
 * Mail through Resend's HTTP API with plain fetch (no SDK dependency), so the
 * key the inbox already uses sends all outbound mail. `from` must be on a
 * domain verified in Resend.
 */
export function resendMailer(
  apiKey: string,
  from: string,
  fetcher: typeof fetch = fetch,
): Mailer {
  return {
    async send(email) {
      const response = await fetcher(RESEND_EMAILS_URL, {
        method: "POST",
        headers: resendHeaders(apiKey, email.idempotencyKey),
        body: JSON.stringify({
          from,
          to: recipients(email.to),
          subject: email.subject,
          text: email.text,
          // JSON.stringify drops undefined fields, so text-only mail omits them.
          html: email.html,
          headers: email.headers,
        }),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        cache: "no-store",
      });
      if (
        response.status === 409 &&
        email.idempotencyKey &&
        (await resendErrorName(response)) === "invalid_idempotent_request"
      ) {
        throw new DuplicateSendError();
      }
      if (!response.ok) {
        throw new Error(`Resend returned ${response.status}`);
      }
    },
  };
}

/** The configured mailer, or null when no provider is set up. */
export async function configuredMailer(
  env: Env = process.env,
): Promise<Mailer | null> {
  const provider = mailProvider(env);
  if (provider === "resend") {
    return resendMailer(resendApiKey(env) ?? "", resendFromAddress(env));
  }
  return provider === "smtp" ? smtpMailer(Object.freeze({ ...env })) : null;
}
