// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// NOTIFICATION TYPES
// Shared shapes for channels, send input/output, delivery records, and
// scheduled notification entries.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type Channel = "email" | "push";

export type TemplateKey =
  | "transactional.emailVerify"
  | "transactional.passwordReset"
  | "transactional.inviteOrg"
  | "vouch.thankYou"
  | "vouch.received"
  | "view.notification"
  | "coach.draftsPending"
  | "digest.weeklyBuilder"
  | "cohort.interestVerify"
  | "cohort.interestConfirmed"
  | "cohort.interestResubscribed"
  | "inbound.ack";

export type TriggerKind =
  | "transactional"
  | "digest"
  | "cohortComm"
  | "sponsorComm"
  | "driftNudge"
  | "agentDraft"
  | "follow";

export interface SendInput {
  channel: Channel;
  template: TemplateKey;
  recipients: {
    type: "builder" | "email";
    ids: string[];
  };
  data: Record<string, unknown>;
  triggerSource: {
    kind: TriggerKind;
    agentActionId?: string;
    organizerUid?: string;
  };
  scheduleAt?: Date;
  bypassPreferences?: boolean;
}

export interface SendResult {
  queued: number;
  skipped: Array<{ recipientId: string; reason: string }>;
  deliveryIds: string[];
}

export type DeliveryStatus =
  | "queued"
  | "sending"
  | "sent"
  | "delivered"
  | "bounced"
  | "complained"
  | "failed"
  | "skipped";

export interface NotificationDelivery {
  id: string;
  channel: Channel;
  template: TemplateKey;
  to: string;
  recipientBuilderId?: string;
  triggerSource: SendInput["triggerSource"];
  status: DeliveryStatus;
  provider: "resend" | "smtp";
  providerMessageId?: string;
  attempts: number;
  queuedAt: Date;
  scheduledFor?: Date;
  sentAt?: Date;
  deliveredAt?: Date;
  failedAt?: Date;
  lastError?: string;
  skippedReason?: string;
  chapterId?: string;
  cohortId?: string;
}

export interface ScheduledNotification {
  id: string;
  channel: Channel;
  template: TemplateKey;
  to: string;
  recipientBuilderId?: string;
  triggerSource: SendInput["triggerSource"];
  data: Record<string, unknown>;
  scheduledFor: Date;
  reason: "scheduled";
  createdAt: Date;
  processedAt?: Date;
  deliveryId?: string;
}
