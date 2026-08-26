// oxlint-disable anti-slop/no-module-mocking -- isolate this compatibility barrel from provider adapters.
import { describe, expect, it, vi } from "vitest";

const {
  mockDispatchNotification,
  mockProcessScheduledNotifications,
  mockRecordBounce,
  mockSendTransactionalEmail,
  mockSendDigestEmail,
  mockGetDeliveryByProviderId,
  mockUpdateDeliveryStatus,
} = vi.hoisted(() => ({
  mockDispatchNotification: vi.fn(),
  mockProcessScheduledNotifications: vi.fn(),
  mockRecordBounce: vi.fn(),
  mockSendTransactionalEmail: vi.fn(),
  mockSendDigestEmail: vi.fn(),
  mockGetDeliveryByProviderId: vi.fn(),
  mockUpdateDeliveryStatus: vi.fn(),
}));

vi.mock("../notifications/dispatcher", () => ({
  dispatchNotification: mockDispatchNotification,
  processScheduledNotifications: mockProcessScheduledNotifications,
  recordBounce: mockRecordBounce,
  sendTransactionalEmail: mockSendTransactionalEmail,
  sendDigestEmail: mockSendDigestEmail,
  getDeliveryByProviderId: mockGetDeliveryByProviderId,
  updateDeliveryStatus: mockUpdateDeliveryStatus,
}));

vi.mock("../notifications/preferences", () => ({
  TEMPLATE_PREFERENCE_MAP: { "transactional.emailVerify": { transactional: true } },
}));

vi.mock("../notifications/templates", () => ({
  renderTemplate: vi.fn(),
}));

import {
  TEMPLATE_PREFERENCE_MAP,
  dispatchNotification,
  getDeliveryByProviderId,
  processScheduledNotifications,
  recordBounce,
  renderTemplate,
  send,
  sendDigestEmail,
  sendTransactionalEmail,
  updateDeliveryStatus,
} from "../outboundNotificationService";

describe("outboundNotificationService compatibility boundary", () => {
  it("keeps the stable send alias and delivery exports wired to the dispatcher", () => {
    expect(send).toBe(mockDispatchNotification);
    expect(dispatchNotification).toBe(mockDispatchNotification);
    expect(processScheduledNotifications).toBe(mockProcessScheduledNotifications);
    expect(recordBounce).toBe(mockRecordBounce);
    expect(sendTransactionalEmail).toBe(mockSendTransactionalEmail);
    expect(sendDigestEmail).toBe(mockSendDigestEmail);
    expect(getDeliveryByProviderId).toBe(mockGetDeliveryByProviderId);
    expect(updateDeliveryStatus).toBe(mockUpdateDeliveryStatus);
  });

  it("re-exports preference and renderer boundaries without altering their contracts", () => {
    expect(TEMPLATE_PREFERENCE_MAP).toEqual({
      "transactional.emailVerify": { transactional: true },
    });
    expect(renderTemplate).toBeInstanceOf(Function);
  });
});
