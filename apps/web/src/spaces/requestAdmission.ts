import type { SpaceUseRequestV1 } from "./contracts";
export type SpaceRequestEvidence = Pick<
  SpaceUseRequestV1,
  | "requesterKind"
  | "requesterId"
  | "status"
  | "expiresAt"
  | "requestedStartsAt"
  | "requestedEndsAt"
>;
export function spaceRequestCoversCohortSession(
  request: SpaceRequestEvidence,
  cohortId: string,
  meeting: { startsAt: string; endsAt: string },
  nowMs: number,
): boolean {
  return (
    request.requesterKind === "cohort" &&
    request.requesterId === cohortId &&
    request.status === "accepted" &&
    (request.expiresAt === null || Date.parse(request.expiresAt) > nowMs) &&
    Date.parse(request.requestedStartsAt) <= Date.parse(meeting.startsAt) &&
    Date.parse(request.requestedEndsAt) >= Date.parse(meeting.endsAt)
  );
}
