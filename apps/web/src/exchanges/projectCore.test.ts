import { describe, expect, it } from "vitest";

import {
  markResponseSeen,
  moveResponse,
  openResponse,
  responseId,
  responseNotice,
  responseStatus,
  responseView,
} from "./projectCore";

const T0 = new Date("2026-11-24T15:00:00.000Z");
const later = new Date("2026-11-25T15:00:00.000Z");

const sent = openResponse(
  {
    id: responseId("ask-1", "dan"),
    ownerId: "maya",
    projectId: "mural",
    askId: "ask-1",
    askRevision: 2,
    subject: "A second pair of hands.",
    responderId: "dan",
    responderName: "Dan",
    message: "I can prime on Saturdays.",
  },
  T0,
);

describe("a response to a Project's ask", () => {
  it("has one id per ask and responder", () => {
    expect(responseId("ask-1", "dan")).toBe(responseId("ask-1", "dan"));
    expect(responseId("ask-1", "dan")).not.toBe(responseId("ask-2", "dan"));
    expect(responseId("ask-1", "dan")).not.toBe(responseId("ask-1", "eve"));
  });

  it("starts as the responder's words, waiting on the Project", () => {
    expect(responseStatus(sent)).toBe("sent");
    expect(responseView(sent)).toMatchObject({
      message: "I can prime on Saturdays.",
      reply: null,
      status: "sent",
      news: false,
    });
  });

  it("is answered or closed by the Project once, and then it is over", () => {
    const replied = moveResponse(
      sent,
      "project",
      "answered",
      "Come Saturday.",
      later,
    );
    expect(responseView(replied)).toMatchObject({
      reply: "Come Saturday.",
      status: "replied",
      news: true,
    });
    expect(() =>
      moveResponse(replied, "project", "declined", undefined, later),
    ).toThrow("already closed");
    expect(
      responseStatus(
        moveResponse(sent, "project", "declined", undefined, later),
      ),
    ).toBe("closed");
  });

  it("is withdrawn only by the responder, who takes their words back", () => {
    expect(() =>
      moveResponse(sent, "project", "withdrawn", undefined, later),
    ).toThrow();
    expect(() =>
      moveResponse(sent, "responder", "answered", "me", later),
    ).toThrow();
    const taken = moveResponse(
      sent,
      "responder",
      "withdrawn",
      undefined,
      later,
    );
    expect(responseView(taken)).toMatchObject({
      status: "withdrawn",
      senderName: "",
      message: "",
    });
  });

  it("tells the Project's owners while it waits, and the responder once", () => {
    expect(responseNotice(sent, "project")).toMatchObject({
      asks: true,
      says: "Dan responded to your ask, A second pair of hands.",
    });
    expect(responseNotice(sent, "responder")).toBeNull();

    const replied = moveResponse(sent, "project", "answered", "Come.", later);
    expect(responseNotice(replied, "project")).toBeNull();
    const news = responseNotice(replied, "responder");
    expect(news).toMatchObject({ asks: false });
    expect(news?.id).toContain("replied");

    const read = markResponseSeen(replied, later);
    expect(responseNotice(read, "responder")).toBeNull();
    expect(responseView(read).news).toBe(false);
  });
});
