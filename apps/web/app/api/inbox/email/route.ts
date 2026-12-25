import { readEventContext } from "@/events/readContext";
import { inboxWebhookSecret, isInboxEnabled } from "@/inbox/config";
import { inboxExtractionRunner } from "@/inbox/extractionRuntime";
import { createInboxWebhookHandler } from "@/inbox/intake";
import { resendReceivedEmailFetcher } from "@/inbox/resend";
import { createInboxStore } from "@/inbox/store";
import { createOrganizationRepository } from "@/organizationRecord/repository";
import { adminDb } from "@/services/firebaseAdmin";
import { enforce } from "@/services/http/rateLimit";
import { resendApiKey } from "@/services/mailConfig";
import { systemLogger } from "@/services/systemLogger";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  const apiKey = resendApiKey();
  const repository = createOrganizationRepository();
  return createInboxWebhookHandler({
    enabled: isInboxEnabled,
    secret: inboxWebhookSecret,
    fetchEmail: apiKey ? resendReceivedEmailFetcher(apiKey) : null,
    store: createInboxStore(adminDb),
    findOrganizationBySlug: (slug) => repository.getBySlug(slug),
    jev: inboxExtractionRunner(),
    published: async () => (await readEventContext()).records,
    limit: (key) => enforce("api.webhook-inbound", key),
    log: (message, detail) =>
      systemLogger.webhook("warn", message, { ...detail }),
    now: () => new Date(),
  })(request);
}
