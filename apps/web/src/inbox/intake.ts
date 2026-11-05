import { createHash } from "node:crypto";

import {
  INBOX_CONTENT_RETENTION_DAYS,
  routeKey,
  type InboxMessage,
} from "./contracts";
import { extractInboxEvents } from "./extract";
import {
  ReceivedWebhookSchema,
  type ReceivedEmail,
  type ReceivedEmailFetcher,
} from "./resend";
import { routeRecipients } from "./routing";
import { cleanSubject, sanitizeEmail } from "./sanitize";
import { signatureHeaders, verifySignature } from "./signature";
import type { InboxStore } from "./store";

import type { EventSourceRecord } from "@/events/schema";
import { noStoreJson } from "@/lib/http/noStoreJson";
import type { OrganizationRecordV1 } from "@/organizations/contracts";
import type { JevRunner } from "@/services/jev";

/** Webhook metadata is small; anything larger is not from Resend. */
const MAX_WEBHOOK_BYTES = 256 * 1024;
const DAY_MS = 86_400_000;

export interface InboxLogDetail {
  readonly reason: string;
  readonly route?: string;
}

export interface InboxWebhookDependencies {
  /** The kill switch: false acknowledges and discards every message. */
  readonly enabled: () => boolean;
  readonly secret: () => string | null;
  /** Null when RESEND_API_KEY is not set. */
  readonly fetchEmail: ReceivedEmailFetcher | null;
  readonly store: InboxStore;
  readonly findOrganizationBySlug: (
    slug: string,
  ) => Promise<OrganizationRecordV1 | null>;
  /** Null without TYPESAFE_API_KEY: messages wait as pending extraction. */
  readonly jev: JevRunner | null;
  readonly published: () =>
    | readonly EventSourceRecord[]
    | Promise<readonly EventSourceRecord[]>;
  /** Returns a 429 response when a route is over budget. */
  readonly limit: (key: string) => Promise<Response | null>;
  readonly log: (message: string, detail: InboxLogDetail) => void;
  readonly now: () => Date;
}

/** One message per Message-ID, whichever inbox address received it. */
export function inboxMessageId(
  messageId: string | null,
  emailId: string,
): string {
  return createHash("sha256")
    .update(messageId ? `message:${messageId.trim()}` : `email:${emailId}`)
    .digest("hex");
}

function senderDomain(from: string | null | undefined): string | null {
  const match = /@([a-z0-9.-]+\.[a-z]{2,})>?\s*$/i.exec(from ?? "");
  return match?.[1]?.toLowerCase() ?? null;
}

function authResult(value: string | null | undefined): string | null {
  return value ? value.slice(0, 40) : null;
}

/** Applies an extraction to a stored message. */
export async function extractMessage(
  message: InboxMessage,
  dependencies: Pick<InboxWebhookDependencies, "jev" | "published">,
  now: Date,
): Promise<InboxMessage> {
  if (message.content === null) {
    return {
      ...message,
      extractionNote: "The email content was purged; nothing to read.",
      updatedAt: now.toISOString(),
    };
  }
  try {
    const extraction = await extractInboxEvents({
      markdown: message.content,
      route: message.route,
      now,
      run: dependencies.jev,
      published: await dependencies.published(),
    });
    if (extraction.candidates === null) {
      return {
        ...message,
        status: "pending_extraction",
        extractionNote: extraction.note,
        updatedAt: now.toISOString(),
      };
    }
    return {
      ...message,
      status: "in_review",
      candidates: extraction.candidates,
      extractionNote: extraction.note,
      updatedAt: now.toISOString(),
    };
  } catch (error) {
    return {
      ...message,
      status: "pending_extraction",
      extractionNote:
        `Extraction failed: ${error instanceof Error ? error.message : String(error)}`.slice(
          0,
          500,
        ),
      updatedAt: now.toISOString(),
    };
  }
}

export function applyExtraction(
  current: InboxMessage,
  original: InboxMessage,
  extracted: InboxMessage,
): InboxMessage {
  if (
    current.status !== "pending_extraction" ||
    current.updatedAt !== original.updatedAt
  ) {
    return current;
  }
  return {
    ...current,
    status: extracted.status,
    candidates: extracted.candidates,
    extractionNote: extracted.extractionNote,
    updatedAt: extracted.updatedAt,
  };
}

function newMessage(
  id: string,
  email: ReceivedEmail,
  fallbackSubject: string,
  route: InboxMessage["route"],
  now: Date,
): InboxMessage {
  const { subject, markdown } = sanitizeEmail({
    subject: email.subject ?? fallbackSubject,
    html: email.html ?? null,
    text: email.text ?? null,
  });
  const at = now.toISOString();
  return {
    id,
    resendEmailId: email.id,
    route,
    subject: subject || cleanSubject(fallbackSubject),
    senderDomain: senderDomain(email.from),
    authentication: email.authentication
      ? {
          spf: authResult(email.authentication.spf),
          dkim: authResult(email.authentication.dkim),
          dmarc: authResult(email.authentication.dmarc),
        }
      : null,
    attachmentCount: email.attachments.length,
    status: "pending_extraction",
    extractionNote: null,
    content: markdown,
    contentExpiresAt: new Date(
      now.getTime() + INBOX_CONTENT_RETENTION_DAYS * DAY_MS,
    ).toISOString(),
    candidates: [],
    receivedAt: at,
    updatedAt: at,
  };
}

function parseJson(body: string): ReturnType<typeof JSON.parse> {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

async function readBody(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_WEBHOOK_BYTES) {
    return null;
  }
  const body = await request.text();
  return Buffer.byteLength(body) > MAX_WEBHOOK_BYTES ? null : body;
}

/**
 * POST /api/inbox/email. A 2xx tells Resend not to retry, so refused and
 * duplicate mail is acknowledged; only failures worth retrying (no API key,
 * rate limit, Resend or Firestore errors) return an error status.
 */
export function createInboxWebhookHandler(
  dependencies: InboxWebhookDependencies,
) {
  const ignored = (reason: string, route?: string) => {
    dependencies.log("Buffalo Inbox ignored a message", { reason, route });
    return noStoreJson({ ok: true, ignored: reason });
  };

  return async function handle(request: Request): Promise<Response> {
    const secret = dependencies.secret();
    if (!secret) {
      return noStoreJson({ error: "Inbox is not configured" }, 503);
    }
    const body = await readBody(request);
    if (body === null) {
      return noStoreJson({ error: "Payload too large" }, 413);
    }
    const now = dependencies.now();
    const check = verifySignature(
      secret,
      signatureHeaders(request.headers),
      body,
      now,
    );
    if (!check.ok) {
      dependencies.log("Buffalo Inbox rejected a webhook signature", {
        reason: check.reason,
      });
      return noStoreJson({ error: "Invalid signature" }, 401);
    }
    if (!dependencies.enabled()) {
      return ignored("disabled");
    }
    const parsed = ReceivedWebhookSchema.safeParse(parseJson(body));
    if (!parsed.success) {
      return noStoreJson({ error: "Unexpected webhook payload" }, 400);
    }
    const data = parsed.data.data;
    if (parsed.data.type !== "email.received" || !data) {
      return ignored("not-email-received");
    }
    const decision = await routeRecipients(
      [...data.received_for, ...data.to],
      dependencies.findOrganizationBySlug,
    );
    if (!decision.ok) {
      return ignored(decision.reason);
    }
    const key = routeKey(decision.route);
    if (await dependencies.store.isOptedOut(key)) {
      return ignored("opted-out", key);
    }
    const limited = await dependencies.limit(`inbox:${key}`);
    if (limited) {
      return limited;
    }
    const id = inboxMessageId(data.message_id ?? null, data.email_id);
    if (await dependencies.store.exists(id)) {
      return noStoreJson({ ok: true, duplicate: true });
    }
    if (!dependencies.fetchEmail) {
      return noStoreJson({ error: "Inbox cannot read email content" }, 503);
    }
    try {
      const email = await dependencies.fetchEmail(data.email_id);
      const message = newMessage(
        id,
        email,
        data.subject ?? "",
        decision.route,
        now,
      );
      if (!(await dependencies.store.create(message))) {
        return noStoreJson({ ok: true, duplicate: true });
      }
      const extracted = await extractMessage(message, dependencies, now);
      await dependencies.store.update(id, (current) =>
        applyExtraction(current, message, extracted),
      );
      return noStoreJson(
        {
          ok: true,
          status: extracted.status,
          candidates: extracted.candidates.length,
        },
        201,
      );
    } catch (error) {
      dependencies.log("Buffalo Inbox could not store a message", {
        reason: error instanceof Error ? error.message : String(error),
        route: key,
      });
      return noStoreJson({ error: "Inbox processing failed" }, 502);
    }
  };
}
