import { responseRecordSchema, type AskResponse } from "./contracts";

export const responseViewSchema = responseRecordSchema.omit({
  ownerId: true,
  recipientId: true,
});

/** Private participants see the exchange, not each other's internal account identifiers. */
export function responseForParticipant(response: AskResponse) {
  return {
    id: response.id,
    revision: response.revision,
    askId: response.askId,
    askRevision: response.askRevision,
    senderName: response.senderName,
    message: response.message,
    recipientReply: response.recipientReply,
    status: response.status,
    createdAt: response.createdAt,
    updatedAt: response.updatedAt,
  };
}
