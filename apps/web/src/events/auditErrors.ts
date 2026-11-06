export type EventAuditErrorType =
  | "removed"
  | "cancelled-still-listed"
  | "wrong-date"
  | "wrong-end-date"
  | "wrong-time"
  | "wrong-venue";

export interface EventAuditError {
  type: EventAuditErrorType;
  severity: "material" | "minor";
  ours: string;
  source: string;
}
