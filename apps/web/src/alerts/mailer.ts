import { resendApiKey, resendFromAddress } from "@/inbox/config";

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
  headers: Record<string, string>;
}

/** The one thing delivery needs from a mail provider; tests pass a fake. */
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

/** Mail through the shared nodemailer transport (`SMTP_*`). */
export async function smtpMailer(): Promise<Mailer> {
  const { SMTP_FROM, transporter } = await import("@/services/emailTransport");
  return {
    async send(email) {
      await transporter.sendMail({ from: SMTP_FROM, ...email });
    },
  };
}

/**
 * Mail through Resend's HTTP API with plain fetch (no SDK dependency), so the
 * key the inbox already uses sends alerts too. `from` must be on a domain
 * verified in Resend.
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
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [email.to],
          subject: email.subject,
          text: email.text,
          html: email.html,
          headers: email.headers,
        }),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error(`Resend returned ${response.status}`);
      }
    },
  };
}

export type MailProvider = "resend" | "smtp";

/**
 * Resend is the primary provider: chosen whenever RESEND_API_KEY is set, the
 * same key the inbox uses. SMTP (SMTP_USER and SMTP_PASS) is the fallback.
 */
export function mailProvider(env: Env = process.env): MailProvider | null {
  if (resendApiKey(env)) {
    return "resend";
  }
  if (env["SMTP_USER"]?.trim() && env["SMTP_PASS"]?.trim()) {
    return "smtp";
  }
  return null;
}

/** The configured mailer, or null when no provider is set up. */
export async function configuredMailer(
  env: Env = process.env,
): Promise<Mailer | null> {
  const key = resendApiKey(env);
  if (key) {
    return resendMailer(key, resendFromAddress(env));
  }
  return mailProvider(env) === "smtp" ? smtpMailer() : null;
}
