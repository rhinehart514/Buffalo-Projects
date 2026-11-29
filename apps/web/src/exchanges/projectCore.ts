import { createHash } from "node:crypto";

import type {
  ProjectExchange,
  ResponseMove,
  ResponseStatus,
  ResponseView,
} from "./projectContracts";

import { BuildConflict } from "@/lib/operationErrors";

/**
 * The rules of a response. Pure: given the moves so far, who may move next.
 * A response is one record per ask and responder, so a second one is refused
 * rather than stacked.
 */

type Did = ResponseMove["did"];
type By = ResponseMove["by"];

const NEXT: Partial<Record<Did, readonly (readonly [Did, By])[]>> = {
  sent: [
    ["answered", "project"],
    ["declined", "project"],
    ["withdrawn", "responder"],
  ],
};

export function responseId(askId: string, responderId: string): string {
  return createHash("sha256")
    .update(JSON.stringify([askId, responderId]))
    .digest("hex");
}

function last(exchange: Pick<ProjectExchange, "moves">): ResponseMove {
  const move = exchange.moves.at(-1);
  if (!move) {
    throw new BuildConflict("A response always has a first move.");
  }
  return move;
}

export function responseStatus(
  exchange: Pick<ProjectExchange, "moves">,
): ResponseStatus {
  switch (last(exchange).did) {
    case "answered":
      return "replied";
    case "declined":
      return "closed";
    case "withdrawn":
      return "withdrawn";
    case "sent":
      return "sent";
  }
}

export function openResponse(
  input: Pick<
    ProjectExchange,
    | "id"
    | "ownerId"
    | "projectId"
    | "askId"
    | "askRevision"
    | "subject"
    | "responderId"
    | "responderName"
  > & { message: string },
  now: Date,
): ProjectExchange {
  const at = now.toISOString();
  const { message, ...rest } = input;
  return {
    ...rest,
    kind: "response",
    moves: [{ at, by: "responder", did: "sent", note: message }],
    seenAt: null,
    createdAt: at,
    updatedAt: at,
  };
}

/** Add one move by one side, or refuse it. */
export function moveResponse(
  exchange: ProjectExchange,
  by: By,
  did: Did,
  note: string | undefined,
  now: Date,
): ProjectExchange {
  const allowed = (NEXT[last(exchange).did] ?? []).some(
    ([step, who]) => step === did && who === by,
  );
  if (!allowed) {
    throw new BuildConflict(
      responseStatus(exchange) === "sent"
        ? "That can't happen at this point."
        : "This is already closed.",
    );
  }
  const at = now.toISOString();
  if (did === "withdrawn") {
    // Taking it back takes the words back too; the record only keeps that it happened.
    return {
      ...exchange,
      responderName: "",
      moves: [
        ...exchange.moves.map((move) => ({ ...move, note: undefined })),
        { at, by, did },
      ],
      updatedAt: at,
    };
  }
  return {
    ...exchange,
    moves: [...exchange.moves, { at, by, did, note }],
    updatedAt: at,
  };
}

export function markResponseSeen(
  exchange: ProjectExchange,
  now: Date,
): ProjectExchange {
  // Strictly after the last move, so looking in the same instant still counts.
  const seenAt = new Date(
    Math.max(now.getTime(), Date.parse(exchange.updatedAt) + 1),
  ).toISOString();
  return { ...exchange, seenAt };
}

/** A reply the responder hasn't looked at yet. */
function hasNews(exchange: ProjectExchange): boolean {
  const latest = last(exchange);
  return (
    latest.by === "project" &&
    (exchange.seenAt === null || exchange.seenAt <= latest.at)
  );
}

export function responseView(exchange: ProjectExchange): ResponseView {
  const first = exchange.moves[0];
  const reply = exchange.moves.find((move) => move.by === "project");
  return {
    id: exchange.id,
    askId: exchange.askId,
    subject: exchange.subject,
    senderName: exchange.responderName,
    message: first?.note ?? "",
    reply: reply?.did === "answered" ? (reply.note ?? null) : null,
    status: responseStatus(exchange),
    news: hasNews(exchange),
    createdAt: exchange.createdAt,
    updatedAt: exchange.updatedAt,
  };
}

/**
 * What a response says to a person in a notice, or nothing. The Project's
 * owners are asked to reply while it waits; the responder hears of a reply
 * once. The id changes with the move, so the same news is never sent twice.
 */
export function responseNotice(
  exchange: ProjectExchange,
  as: "project" | "responder",
): { id: string; says: string; asks: boolean } | null {
  const status = responseStatus(exchange);
  const subject = exchange.subject.replace(/\.$/, "");
  if (as === "project") {
    return status === "sent"
      ? {
          id: `response:${exchange.id}:sent`,
          says: `${exchange.responderName} responded to your ask, ${subject}.`,
          asks: true,
        }
      : null;
  }
  if (!hasNews(exchange)) {
    return null;
  }
  return {
    id: `response:${exchange.id}:${status}`,
    says:
      status === "replied"
        ? `The owner of ${subject} replied to your response.`
        : `The owner of ${subject} closed your response.`,
    asks: false,
  };
}
