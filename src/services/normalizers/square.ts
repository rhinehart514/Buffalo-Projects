// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SQUARE NORMALIZER
// Consumes webhook events:
//   order.created      → WorkEntry (source='square_order')
//   order.updated      → update existing WorkEntry
//   catalog.version.updated → WorkEntry per new item
//   payment.created    → aggregated nightly; no WorkEntry here
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { adminDb } from "@/services/firebaseAdmin";
import { createWorkEntryIdempotent } from "@/services/workEntryService";

export interface SquareNormalizePayload {
  event: string;
  deliveryId: string;
  body: SquareWebhookBody;
}

interface SquareOrder {
  id?: string;
  created_at?: string;
  updated_at?: string;
  state?: string;
  total_money?: { amount?: number; currency?: string };
  line_items?: Array<{ name?: string; quantity?: string }>;
  location_id?: string;
}

interface SquareWebhookBody {
  merchant_id?: string;
  event_id?: string;
  type?: string;
  data?: {
    type?: string;
    id?: string;
    object?: {
      order?: SquareOrder;
      catalog_version?: { updated_at?: string };
    };
  };
}

export interface NormalizeResult {
  status: "ok" | "skipped";
  skipReason?: string;
  workEntryIds: string[];
  milestoneIds: string[];
}

export async function normalizeSquare(
  payload: SquareNormalizePayload,
): Promise<NormalizeResult> {
  const merchantId = payload.body.merchant_id;
  if (!merchantId) {
    return {
      status: "skipped",
      skipReason: "no-merchant",
      workEntryIds: [],
      milestoneIds: [],
    };
  }
  const builderId = await resolveBuilderIdByMerchant(merchantId);
  if (!builderId) {
    return {
      status: "skipped",
      skipReason: "builder-not-found",
      workEntryIds: [],
      milestoneIds: [],
    };
  }

  switch (payload.event) {
    case "order.created":
    case "order.updated":
      return handleOrder(builderId, payload.body);
    case "catalog.version.updated":
      return handleCatalogVersion(builderId, payload.body);
    default:
      return {
        status: "skipped",
        skipReason: `unhandled-event:${payload.event}`,
        workEntryIds: [],
        milestoneIds: [],
      };
  }
}

async function resolveBuilderIdByMerchant(
  merchantId: string,
): Promise<string | null> {
  const snap = await adminDb
    .collectionGroup("evidenceSources")
    .where("provider", "==", "square")
    .where("externalId", "==", merchantId)
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  return (snap.docs[0]!.data()["builderId"] as string) ?? null;
}

async function handleOrder(
  builderId: string,
  body: SquareWebhookBody,
): Promise<NormalizeResult> {
  const order = body.data?.object?.order;
  if (!order?.id) {
    return {
      status: "skipped",
      skipReason: "no-order-id",
      workEntryIds: [],
      milestoneIds: [],
    };
  }
  if (order.state && order.state !== "COMPLETED") {
    return {
      status: "skipped",
      skipReason: `state:${order.state}`,
      workEntryIds: [],
      milestoneIds: [],
    };
  }
  const totalCents = order.total_money?.amount ?? 0;
  const totalUsd = (totalCents / 100).toFixed(2);
  const itemCount = order.line_items?.length ?? 0;
  const title = `Order: ${itemCount} item${itemCount === 1 ? "" : "s"}, $${totalUsd}`;
  const occurredAt = order.created_at ? new Date(order.created_at) : new Date();

  const result = await createWorkEntryIdempotent(
    builderId,
    `order:${order.id}`,
    {
      source: "square_order",
      title,
      visibility: "public",
      occurredAt,
    },
  );
  return {
    status: result.created ? "ok" : "skipped",
    ...(result.created ? {} : { skipReason: "duplicate" }),
    workEntryIds: result.created ? [result.id] : [],
    milestoneIds: [],
  };
}

async function handleCatalogVersion(
  builderId: string,
  body: SquareWebhookBody,
): Promise<NormalizeResult> {
  // Catalog versioning events don't include per-item diff; v1 records a
  // single marker entry so the UI can prompt the builder to write about what
  // they just listed. A richer diff requires a subsequent catalog fetch.
  const updatedAt =
    body.data?.object?.catalog_version?.updated_at ?? new Date().toISOString();
  const result = await createWorkEntryIdempotent(
    builderId,
    `catalog:${updatedAt}`,
    {
      source: "square_catalog",
      title: "Updated catalog",
      visibility: "public",
      occurredAt: new Date(updatedAt),
    },
  );
  return {
    status: result.created ? "ok" : "skipped",
    workEntryIds: result.created ? [result.id] : [],
    milestoneIds: [],
  };
}
