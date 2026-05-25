// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OUTBOUND NOTIFICATION SERVICE (barrel)
// Re-exports the notifications module for existing consumers. The real
// implementation lives in `./notifications/`.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export {
  dispatchNotification,
  dispatchNotification as send,
  getDeliveryByProviderId,
  processScheduledNotifications,
  recordBounce,
  sendDigestEmail,
  sendTransactionalEmail,
  updateDeliveryStatus,
} from "./notifications/dispatcher";
export { TEMPLATE_PREFERENCE_MAP } from "./notifications/preferences";
export { renderTemplate } from "./notifications/templates";
export type { RenderedTemplate } from "./notifications/templates";
export type {
  Channel,
  DeliveryStatus,
  NotificationDelivery,
  ScheduledNotification,
  SendInput,
  SendResult,
  TemplateKey,
  TriggerKind,
} from "./notifications/types";
