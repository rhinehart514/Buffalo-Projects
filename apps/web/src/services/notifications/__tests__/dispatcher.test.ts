import { beforeEach, describe, expect, it } from "vitest";

import {
  createNotificationDispatcher,
  type NotificationDispatcherDependencies,
} from "../dispatcher";
import { TEMPLATE_PREFERENCE_MAP } from "../preferences";
import type { ScheduledNotification } from "../types";

type HarnessSendResult = {
  success: boolean;
  messageId?: string;
  error?: string;
};
type DeliveryLog = Parameters<
  NotificationDispatcherDependencies["createDeliveryRecord"]
>[0];
type StatusLog = Parameters<
  NotificationDispatcherDependencies["updateDeliveryStatus"]
>[1];
type BounceLog = Parameters<
  NotificationDispatcherDependencies["recordBounce"]
>[0];
type ScheduledUpdateLog = Parameters<
  NotificationDispatcherDependencies["markScheduled"]
>[1];
type LoggerMetadata = Parameters<
  NotificationDispatcherDependencies["loggerError"]
>[1];

function createHarness() {
  const builders = new Map<string, { email?: string }>();
  const preferences = new Map<string, { email: { weeklyDigest?: boolean } }>();
  const hardBounces = new Set<string>();
  const deliveries: DeliveryLog[] = [];
  const statuses: StatusLog[] = [];
  const mails: Array<{ to: string; subject: string }> = [];
  const preferenceLoads: string[] = [];
  const bounceRecords: BounceLog[] = [];
  const disabledBuilders: string[] = [];
  const scheduled: Array<{
    id: string;
    notification: Omit<ScheduledNotification, "id">;
  }> = [];
  const processed: Array<{ id: string; updates: ScheduledUpdateLog }> = [];
  let renderFailure: Error | null = null;
  let sendResult: HarnessSendResult = {
    success: true,
    messageId: "provider-1",
  };
  let sendFailure: Error | null = null;
  const loggedErrors: Array<{ message: string; metadata?: LoggerMetadata }> = [];

  const dependencies: NotificationDispatcherDependencies = {
    templatePreferenceMap: TEMPLATE_PREFERENCE_MAP,
    loadPreference: async (builderId) => {
      preferenceLoads.push(builderId);
      return preferences.get(builderId) ?? null;
    },
    renderTemplate: () => {
      if (renderFailure) {
        throw renderFailure;
      }
      return {
        subject: "Notification subject",
        html: "<p>Notification</p>",
        text: "Notification",
      };
    },
    hasHardBounce: async (address) => hardBounces.has(address.toLowerCase()),
    createDeliveryRecord: async (data) => {
      deliveries.push(data);
      return `delivery-${deliveries.length}`;
    },
    updateDeliveryStatus: async (_deliveryId, updates) => {
      statuses.push(updates);
    },
    sendEmail: async (to, subject) => {
      mails.push({ to, subject });
      if (sendFailure) {
        throw sendFailure;
      }
      return sendResult;
    },
    findBuilder: async (builderId) => builders.get(builderId) ?? null,
    findScheduled: async () => scheduled,
    markScheduled: async (id, updates) => {
      processed.push({ id, updates });
    },
    recordBounce: async (opts) => {
      bounceRecords.push(opts);
      if (
        (opts.bounceType === "hard" || opts.bounceType === "complaint") &&
        opts.channel === "email"
      ) {
        const builder = [...builders.entries()].find(
          ([, value]) =>
            value.email?.toLowerCase() === opts.address.toLowerCase(),
        );
        if (builder) {
          disabledBuilders.push(builder[0]);
        }
      }
    },
    loggerError: (message, metadata) => {
      loggedErrors.push({ message, metadata });
    },
  };

  return {
    dispatcher: createNotificationDispatcher(dependencies),
    builders,
    preferences,
    hardBounces,
    deliveries,
    statuses,
    mails,
    preferenceLoads,
    bounceRecords,
    disabledBuilders,
    loggedErrors,
    scheduled,
    processed,
    setRenderFailure: (error: Error | null) => {
      renderFailure = error;
    },
    setSendResult: (result: HarnessSendResult) => {
      sendResult = result;
    },
    setSendFailure: (error: Error | null) => {
      sendFailure = error;
    },
  };
}

describe("notification dispatcher", () => {
  let harness = createHarness();

  beforeEach(() => {
    harness = createHarness();
  });

  it("sends transactional email without consulting preferences", async () => {
    const result = await harness.dispatcher.sendTransactionalEmail(
      "person@example.com",
      "transactional.emailVerify",
      { confirmUrl: "https://example.com/confirm" },
    );

    expect(result).toEqual({
      queued: 1,
      skipped: [],
      deliveryIds: ["delivery-1"],
    });
    expect(harness.mails).toEqual([
      { to: "person@example.com", subject: "Notification subject" },
    ]);
    expect(harness.statuses[0]).toEqual(
      expect.objectContaining({
        status: "sent",
        providerMessageId: "provider-1",
      }),
    );
  });

  it("skips a builder whose preference disables the template category", async () => {
    harness.builders.set("builder-1", { email: "person@example.com" });
    harness.preferences.set("builder-1", { email: { weeklyDigest: false } });

    const result = await harness.dispatcher.sendDigestEmail(
      "builder-1",
      "digest.weeklyBuilder",
      {
        profileUrl: "https://example.com/b/person",
      },
    );

    expect(result).toEqual({
      queued: 0,
      skipped: [
        { recipientId: "builder-1", reason: "email_weeklyDigest_disabled" },
      ],
      deliveryIds: [],
    });
    expect(harness.mails).toHaveLength(0);
  });

  it("skips missing builders and builders without an email without creating deliveries", async () => {
    const missing = await harness.dispatcher.sendDigestEmail(
      "missing-builder",
      "digest.weeklyBuilder",
      {},
    );

    harness.builders.set("builder-without-email", {});
    const noEmail = await harness.dispatcher.sendDigestEmail(
      "builder-without-email",
      "digest.weeklyBuilder",
      {},
    );

    expect(missing.skipped).toEqual([
      { recipientId: "missing-builder", reason: "builder_not_found" },
    ]);
    expect(noEmail.skipped).toEqual([
      { recipientId: "builder-without-email", reason: "no_address" },
    ]);
    expect(harness.deliveries).toHaveLength(0);
    expect(harness.mails).toHaveLength(0);
  });

  it("allows default digest and view notifications when a builder has no preference document", async () => {
    harness.builders.set("builder-1", { email: "person@example.com" });

    const digest = await harness.dispatcher.sendDigestEmail(
      "builder-1",
      "digest.weeklyBuilder",
      {},
    );
    const view = await harness.dispatcher.dispatchNotification({
      channel: "email",
      template: "view.notification",
      recipients: { type: "builder", ids: ["builder-1"] },
      data: {},
      triggerSource: { kind: "follow" },
    });

    expect(digest.queued).toBe(1);
    expect(view.queued).toBe(1);
    expect(harness.preferenceLoads).toEqual(["builder-1", "builder-1"]);
    expect(harness.mails).toHaveLength(2);
  });

  it("requires explicit preferences for non-default builder notifications", async () => {
    harness.builders.set("builder-1", { email: "person@example.com" });

    const result = await harness.dispatcher.dispatchNotification({
      channel: "email",
      template: "coach.draftsPending",
      recipients: { type: "builder", ids: ["builder-1"] },
      data: {},
      triggerSource: { kind: "agentDraft" },
    });

    expect(result).toEqual({
      queued: 0,
      skipped: [{ recipientId: "builder-1", reason: "no_prefs_non_default" }],
      deliveryIds: [],
    });
    expect(harness.mails).toHaveLength(0);
  });

  it("does not send to hard-bounced addresses", async () => {
    harness.hardBounces.add("person@example.com");

    const result = await harness.dispatcher.sendTransactionalEmail(
      "PERSON@example.com",
      "transactional.emailVerify",
      {},
    );

    expect(result.skipped).toEqual([
      { recipientId: "PERSON@example.com", reason: "hard_bounce" },
    ]);
    expect(harness.mails).toHaveLength(0);
  });

  it("records push as failed instead of claiming it was delivered", async () => {
    const result = await harness.dispatcher.dispatchNotification({
      channel: "push",
      template: "transactional.emailVerify",
      recipients: { type: "email", ids: ["person@example.com"] },
      data: {},
      triggerSource: { kind: "transactional" },
      bypassPreferences: true,
    });

    expect(result.queued).toBe(0);
    expect(result.skipped).toEqual([
      { recipientId: "person@example.com", reason: "push_not_implemented" },
    ]);
    expect(harness.statuses[0]).toEqual(
      expect.objectContaining({
        status: "failed",
        lastError: "push_not_implemented",
      }),
    );
  });

  it("records provider failures as failed deliveries and returns the provider reason", async () => {
    harness.setSendResult({ success: false, error: "provider rejected" });

    const result = await harness.dispatcher.sendTransactionalEmail(
      "person@example.com",
      "transactional.emailVerify",
      {},
    );

    expect(result).toEqual({
      queued: 0,
      skipped: [{ recipientId: "person@example.com", reason: "provider rejected" }],
      deliveryIds: ["delivery-1"],
    });
    expect(harness.statuses[0]).toEqual(
      expect.objectContaining({ status: "failed", lastError: "provider rejected" }),
    );
  });

  it("converts provider exceptions into failed deliveries so callers can continue", async () => {
    harness.setSendFailure(new Error("SMTP connection reset"));

    const result = await harness.dispatcher.sendTransactionalEmail(
      "person@example.com",
      "transactional.emailVerify",
      {},
    );

    expect(result).toEqual({
      queued: 0,
      skipped: [
        { recipientId: "person@example.com", reason: "SMTP connection reset" },
      ],
      deliveryIds: ["delivery-1"],
    });
    expect(harness.statuses[0]).toEqual(
      expect.objectContaining({ status: "failed", lastError: "SMTP connection reset" }),
    );
    expect(harness.loggedErrors[0]).toEqual(
      expect.objectContaining({ message: "notification send failed" }),
    );
  });

  it("queues scheduled non-transactional mail without sending early", async () => {
    harness.builders.set("builder-1", { email: "person@example.com" });

    const result = await harness.dispatcher.dispatchNotification({
      channel: "email",
      template: "digest.weeklyBuilder",
      recipients: { type: "builder", ids: ["builder-1"] },
      data: {},
      triggerSource: { kind: "digest" },
      scheduleAt: new Date("2026-09-01T12:00:00Z"),
    });

    expect(result).toEqual({
      queued: 1,
      skipped: [],
      deliveryIds: ["delivery-1"],
    });
    expect(harness.mails).toHaveLength(0);
    expect(harness.statuses).toHaveLength(0);
  });

  it("sends transactional mail immediately even when a schedule is supplied", async () => {
    const result = await harness.dispatcher.dispatchNotification({
      channel: "email",
      template: "transactional.emailVerify",
      recipients: { type: "email", ids: ["person@example.com"] },
      data: {},
      triggerSource: { kind: "transactional" },
      scheduleAt: new Date("2026-09-01T12:00:00Z"),
    });

    expect(result.queued).toBe(1);
    expect(harness.mails).toHaveLength(1);
    expect(harness.statuses[0]).toEqual(expect.objectContaining({ status: "sent" }));
  });

  it("disables email preferences after a hard bounce or complaint", async () => {
    harness.builders.set("builder-1", { email: "person@example.com" });

    await harness.dispatcher.recordBounce({
      address: "PERSON@example.com",
      channel: "email",
      bounceType: "hard",
      deliveryId: "delivery-1",
      providerReason: "mailbox unavailable",
    });

    expect(harness.bounceRecords[0]).toEqual(
      expect.objectContaining({
        address: "PERSON@example.com",
        bounceType: "hard",
      }),
    );
    expect(harness.disabledBuilders).toEqual(["builder-1"]);
  });

  it("passes soft and non-email bounce events through without disabling builders", async () => {
    harness.builders.set("builder-1", { email: "person@example.com" });

    await harness.dispatcher.recordBounce({
      address: "person@example.com",
      channel: "email",
      bounceType: "soft",
      deliveryId: "delivery-2",
    });
    await harness.dispatcher.recordBounce({
      address: "person@example.com",
      channel: "push",
      bounceType: "complaint",
      deliveryId: "delivery-3",
    });

    expect(harness.bounceRecords).toHaveLength(2);
    expect(harness.disabledBuilders).toEqual([]);
  });

  it("marks scheduled delivery failures as processed so cron does not retry forever", async () => {
    harness.scheduled.push({
      id: "scheduled-1",
      notification: {
        template: "transactional.emailVerify",
        channel: "email",
        to: "person@example.com",
        data: {},
        triggerSource: { kind: "transactional" },
        scheduledFor: new Date("2026-08-25T00:00:00Z"),
        recipientBuilderId: undefined,
        reason: "scheduled",
        createdAt: new Date("2026-08-24T00:00:00Z"),
      },
    });
    harness.setRenderFailure(new Error("template failed"));

    const result = await harness.dispatcher.processScheduledNotifications();

    expect(result).toEqual({ processed: 1, sent: 0, failed: 1 });
    expect(harness.processed[0]).toEqual({
      id: "scheduled-1",
      updates: { error: "template failed" },
    });
  });

  it("processes scheduled email success and provider failure independently", async () => {
    harness.scheduled.push(
      {
        id: "scheduled-success",
        notification: {
          template: "transactional.emailVerify",
          channel: "email",
          to: "success@example.com",
          data: {},
          triggerSource: { kind: "transactional" },
          scheduledFor: new Date("2026-08-25T00:00:00Z"),
          recipientBuilderId: undefined,
          reason: "scheduled",
          createdAt: new Date("2026-08-24T00:00:00Z"),
        },
      },
      {
        id: "scheduled-failure",
        notification: {
          template: "transactional.emailVerify",
          channel: "email",
          to: "failure@example.com",
          data: {},
          triggerSource: { kind: "transactional" },
          scheduledFor: new Date("2026-08-25T00:00:00Z"),
          recipientBuilderId: undefined,
          reason: "scheduled",
          createdAt: new Date("2026-08-24T00:00:00Z"),
        },
      },
    );
    let sendCount = 0;
    const dispatcher = createNotificationDispatcher({
      sendEmail: async () => {
        sendCount++;
        return sendCount === 1
          ? { success: true, messageId: "provider-success" }
          : { success: false, error: "provider-timeout" };
      },
      findScheduled: async () => harness.scheduled,
      createDeliveryRecord: async (data) => {
        harness.deliveries.push(data);
        return `delivery-${harness.deliveries.length}`;
      },
      updateDeliveryStatus: async (_deliveryId, updates) => {
        harness.statuses.push(updates);
      },
      markScheduled: async (id, updates) => {
        harness.processed.push({ id, updates });
      },
      renderTemplate: () => ({
        subject: "Notification subject",
        html: "<p>Notification</p>",
        text: "Notification",
      }),
    });

    const result = await dispatcher.processScheduledNotifications();

    expect(result).toEqual({ processed: 2, sent: 1, failed: 1 });
    expect(harness.processed).toEqual([
      { id: "scheduled-success", updates: { deliveryId: "delivery-1" } },
      { id: "scheduled-failure", updates: { deliveryId: "delivery-2" } },
    ]);
    expect(harness.statuses[1]).toEqual(
      expect.objectContaining({ status: "failed", lastError: "provider-timeout" }),
    );
  });

  it("marks scheduled push notifications failed without sending email", async () => {
    harness.scheduled.push({
      id: "scheduled-push",
      notification: {
        template: "transactional.emailVerify",
        channel: "push",
        to: "push-recipient",
        data: {},
        triggerSource: { kind: "transactional" },
        scheduledFor: new Date("2026-08-25T00:00:00Z"),
        recipientBuilderId: undefined,
        reason: "scheduled",
        createdAt: new Date("2026-08-24T00:00:00Z"),
      },
    });

    const result = await harness.dispatcher.processScheduledNotifications();

    expect(result).toEqual({ processed: 1, sent: 0, failed: 1 });
    expect(harness.mails).toHaveLength(0);
    expect(harness.statuses[0]).toEqual(
      expect.objectContaining({ status: "failed", lastError: "push_not_implemented" }),
    );
    expect(harness.processed).toEqual([
      { id: "scheduled-push", updates: { deliveryId: "delivery-1" } },
    ]);
  });
});
