import { z } from "zod";

export const GoogleNotificationSchema = z.object({
  url: z.string(),
  type: z.enum(["URL_UPDATED", "URL_DELETED"]),
  reason: z.enum(["new", "changed", "gone", "no-longer-indexable", "backlog"]),
  postedAt: z.string().nullable(),
});
export type GoogleNotification = z.infer<typeof GoogleNotificationSchema>;
export type GoogleNotificationType = GoogleNotification["type"];
