import { afterEach, describe, expect, it, vi } from "vitest";

import {
  dispatchNotification,
  getDeliveryByProviderId,
  processScheduledNotifications,
  recordBounce,
  updateDeliveryStatus,
} from "../dispatcher";
import { loadPreference } from "../preferences";
import { transporter } from "@/services/emailTransport";
import { adminDb } from "@/services/firebaseAdmin";

type Collection = ReturnType<typeof adminDb.collection>;
type DocumentReference = ReturnType<Collection["doc"]>;
type Query = ReturnType<Collection["where"]>;
type DocumentSnapshot = Awaited<ReturnType<DocumentReference["get"]>>;
type QuerySnapshot = Awaited<ReturnType<Query["get"]>>;
type TestValue =
  | string
  | number
  | boolean
  | Date
  | null
  | undefined
  | TestData
  | TestValue[];
type TestData = { [key: string]: TestValue };

function documentSnapshot(
  data: TestData | undefined,
  exists = data !== undefined,
): DocumentSnapshot {
  // SAFETY: the adapter only reads data() from this controlled test snapshot.
  return { exists, data: () => data } as DocumentSnapshot;
}

function querySnapshot(
  docs: Array<{ id: string; data: () => TestData }>,
): QuerySnapshot {
  // SAFETY: the adapter only reads empty, docs, id, and data() from this snapshot.
  return { empty: docs.length === 0, docs } as QuerySnapshot;
}

function oneWhereQuery(collection: Collection) {
  const query = collection.where("field", "==", "value");
  const limited = query.limit(1);
  vi.spyOn(collection, "where").mockReturnValue(query);
  vi.spyOn(query, "limit").mockReturnValue(limited);
  return limited;
}

function twoWhereQuery(collection: Collection) {
  const first = collection.where("field", "==", "value");
  const second = first.where("field", "==", "value");
  const limited = second.limit(1);
  vi.spyOn(collection, "where").mockReturnValue(first);
  vi.spyOn(first, "where").mockReturnValue(second);
  vi.spyOn(second, "limit").mockReturnValue(limited);
  return limited;
}

function replaceAdminCollection(
  resolveCollection: (name: string) => Collection,
): void {
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: vi.fn(resolveCollection),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(adminDb, "collection");
});

describe("default notification adapters", () => {
  it("loads and distinguishes absent default preferences", async () => {
    const builders = adminDb.collection("builders");
    const builder = builders.doc("builder-1");
    const preferences = builder.collection("notificationPrefs");
    const preference = preferences.doc("default");
    replaceAdminCollection(() => builders);
    vi.spyOn(builders, "doc").mockReturnValue(builder);
    vi.spyOn(builder, "collection").mockReturnValue(preferences);
    vi.spyOn(preferences, "doc").mockReturnValue(preference);
    const get = vi.spyOn(preference, "get");

    get.mockResolvedValue(documentSnapshot(undefined, false));
    await expect(loadPreference("builder-1")).resolves.toBeNull();

    const stored = { email: { weeklyDigest: false } };
    get.mockResolvedValue(documentSnapshot(stored));
    await expect(loadPreference("builder-1")).resolves.toEqual(stored);
  });

  it("updates delivery status and resolves provider delivery records", async () => {
    const deliveries = adminDb.collection("notificationDeliveries");
    const delivery = deliveries.doc("delivery-1");
    const update = vi
      .spyOn(delivery, "update")
      .mockResolvedValue(undefined);
    replaceAdminCollection(() => deliveries);
    vi.spyOn(deliveries, "doc").mockReturnValue(delivery);

    await updateDeliveryStatus("delivery-1", { status: "delivered" });

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ status: "delivered", updatedAt: expect.anything() }),
    );

    const query = oneWhereQuery(deliveries);
    vi.spyOn(query, "get").mockResolvedValue(
      querySnapshot([
        {
          id: "delivery-1",
          data: () => ({
            id: "delivery-1",
            channel: "email",
            template: "inbound.ack",
            to: "person@example.com",
            status: "sent",
            provider: "smtp",
            triggerSource: { kind: "transactional" },
            attempts: 1,
            queuedAt: new Date(),
          }),
        },
      ]),
    );

    await expect(getDeliveryByProviderId("provider-1")).resolves.toEqual(
      expect.objectContaining({ id: "delivery-1" }),
    );
  });

  it("returns null when no provider delivery matches", async () => {
    const deliveries = adminDb.collection("notificationDeliveries");
    const query = oneWhereQuery(deliveries);
    replaceAdminCollection(() => deliveries);
    vi.spyOn(query, "get").mockResolvedValue(querySnapshot([]));

    await expect(getDeliveryByProviderId("missing-provider")).resolves.toBeNull();
  });

  it("dispatches through the default builder, bounce, delivery, and SMTP adapters", async () => {
    const builders = adminDb.collection("builders");
    const builder = builders.doc("builder-1");
    vi.spyOn(builder, "get").mockResolvedValue(
      documentSnapshot({ email: "person@example.com" }),
    );
    vi.spyOn(builders, "doc").mockReturnValue(builder);

    const bounces = adminDb.collection("bounceHistory");
    const bounceQuery = twoWhereQuery(bounces);
    vi.spyOn(bounceQuery, "get").mockResolvedValue(querySnapshot([]));

    const deliveries = adminDb.collection("notificationDeliveries");
    const delivery = deliveries.doc("delivery-1");
    vi.spyOn(deliveries, "add").mockResolvedValue(delivery);
    vi.spyOn(deliveries, "doc").mockReturnValue(delivery);
    vi.spyOn(delivery, "update").mockResolvedValue(undefined);

    replaceAdminCollection((name) => {
      if (name === "builders") {
        return builders;
      }
      if (name === "bounceHistory") {
        return bounces;
      }
      return deliveries;
    });
    vi.spyOn(transporter, "sendMail").mockResolvedValue({
      messageId: "provider-1",
    });

    const result = await dispatchNotification({
      channel: "email",
      template: "transactional.emailVerify",
      recipients: { type: "builder", ids: ["builder-1"] },
      data: { verifyUrl: "https://example.com/verify" },
      triggerSource: { kind: "transactional" },
    });

    expect(result).toEqual({
      queued: 1,
      skipped: [],
      deliveryIds: ["delivery-1"],
    });
    expect(transporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "person@example.com",
        subject: "Verify your email for Buffalo Projects",
      }),
    );
  });

  it("turns SMTP adapter exceptions into failed results", async () => {
    const bounces = adminDb.collection("bounceHistory");
    const bounceQuery = twoWhereQuery(bounces);
    vi.spyOn(bounceQuery, "get").mockResolvedValue(querySnapshot([]));
    const deliveries = adminDb.collection("notificationDeliveries");
    const delivery = deliveries.doc("delivery-1");
    vi.spyOn(deliveries, "add").mockResolvedValue(delivery);
    vi.spyOn(deliveries, "doc").mockReturnValue(delivery);
    vi.spyOn(delivery, "update").mockResolvedValue(undefined);
    replaceAdminCollection((name) =>
      name === "bounceHistory" ? bounces : deliveries,
    );
    vi.spyOn(transporter, "sendMail").mockRejectedValue("SMTP unavailable");

    const result = await dispatchNotification({
      channel: "email",
      template: "transactional.emailVerify",
      recipients: { type: "email", ids: ["person@example.com"] },
      data: { verifyUrl: "https://example.com/verify" },
      triggerSource: { kind: "transactional" },
    });

    expect(result.skipped).toEqual([
      { recipientId: "person@example.com", reason: "SMTP unavailable" },
    ]);
  });

  it("processes scheduled records through the default query and marker adapters", async () => {
    const scheduled = adminDb.collection("scheduledNotifications");
    const scheduledQuery = twoWhereQuery(scheduled);
    vi.spyOn(scheduledQuery, "get").mockResolvedValue(
      querySnapshot([
        {
          id: "scheduled-1",
          data: () => ({
            template: "transactional.emailVerify",
            channel: "email",
            to: "person@example.com",
            data: { verifyUrl: "https://example.com/verify" },
            triggerSource: { kind: "transactional" },
            scheduledFor: new Date("2026-08-25T00:00:00Z"),
            reason: "scheduled",
            createdAt: new Date("2026-08-24T00:00:00Z"),
          }),
        },
      ]),
    );
    const deliveryCollection = adminDb.collection("notificationDeliveries");
    const delivery = deliveryCollection.doc("delivery-1");
    vi.spyOn(deliveryCollection, "add").mockResolvedValue(delivery);
    vi.spyOn(deliveryCollection, "doc").mockReturnValue(delivery);
    vi.spyOn(delivery, "update").mockResolvedValue(undefined);
    const scheduledDoc = scheduled.doc("scheduled-1");
    vi.spyOn(scheduled, "doc").mockReturnValue(scheduledDoc);
    const scheduledUpdate = vi
      .spyOn(scheduledDoc, "update")
      .mockResolvedValue(undefined);
    replaceAdminCollection((name) =>
      name === "scheduledNotifications" ? scheduled : deliveryCollection,
    );
    vi.spyOn(transporter, "sendMail").mockResolvedValue({
      messageId: "provider-1",
    });

    await expect(processScheduledNotifications()).resolves.toEqual({
      processed: 1,
      sent: 1,
      failed: 0,
    });
    expect(scheduledUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        deliveryId: "delivery-1",
        processedAt: expect.anything(),
      }),
    );
  });

  it("records a hard bounce and disables matching builder preferences", async () => {
    const bounces = adminDb.collection("bounceHistory");
    const bounceRef = bounces.doc("bounce-1");
    vi.spyOn(bounces, "add").mockResolvedValue(bounceRef);

    const builders = adminDb.collection("builders");
    const builderQuery = oneWhereQuery(builders);
    const builderDoc = builders.doc("builder-1");
    const prefs = builderDoc.collection("notificationPrefs");
    const defaultPrefs = prefs.doc("default");
    const set = vi.spyOn(defaultPrefs, "set").mockResolvedValue(undefined);
    vi.spyOn(builders, "doc").mockReturnValue(builderDoc);
    vi.spyOn(builderDoc, "collection").mockReturnValue(prefs);
    vi.spyOn(prefs, "doc").mockReturnValue(defaultPrefs);
    vi.spyOn(builderQuery, "get").mockResolvedValue(
      querySnapshot([{ id: "builder-1", data: () => ({}) }]),
    );
    replaceAdminCollection((name) =>
      name === "bounceHistory" ? bounces : builders,
    );

    await recordBounce({
      address: "PERSON@example.com",
      channel: "email",
      bounceType: "hard",
      providerMessageId: "provider-1",
      providerReason: "mailbox unavailable",
      deliveryId: "delivery-1",
    });

    expect(bounces.add).toHaveBeenCalledWith(
      expect.objectContaining({
        address: "person@example.com",
        autoDisabled: true,
        bounceType: "hard",
      }),
    );
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({
        email: expect.objectContaining({
          weeklyDigest: false,
          viewNotifications: false,
        }),
      }),
      { merge: true },
    );
  });
});
