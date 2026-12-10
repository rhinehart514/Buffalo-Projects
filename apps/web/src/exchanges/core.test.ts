import { describe, expect, it } from "vitest";

import type { Exchange, MoveKind, OpenExchange } from "./contracts";
import {
  applyMove,
  ExchangeRuleError,
  isClosed,
  isOverdue,
  linkView,
  movesFor,
  openExchange,
  payDue,
  turn,
} from "./core";

const T0 = new Date("2026-11-10T15:00:00.000Z");
const later = (days: number) =>
  new Date(T0.getTime() + days * 24 * 60 * 60 * 1000);

const ask: OpenExchange = {
  kind: "question",
  subject: "Is Controls Engineer still open?",
  with: { kind: "organization", name: "Moog", organizationSlug: "moog" },
  sent: true,
};
const agreement: OpenExchange = {
  kind: "agreement",
  subject: "Booking page for the shop",
  with: { kind: "person", name: "Dana Reyes" },
  terms: { work: "A booking page.", amountCents: 150_000, payWithinDays: 30 },
  sent: true,
};

function play(
  start: Exchange,
  moves: readonly [MoveKind, "owner" | "link" | "system", number, string?][],
): Exchange {
  return moves.reduce(
    (exchange, [did, actor, day, note]) =>
      applyMove(exchange, { did, note }, actor, later(day)),
    start,
  );
}

describe("an ask", () => {
  it("waits on the other side once sent, and is the owner's again when answered", () => {
    const sent = openExchange(ask, "a1", T0);
    expect(turn(sent, T0.getTime())).toBe("theirs");
    expect(movesFor(sent, "link")).toEqual(["answered", "declined"]);

    const answered = play(sent, [
      ["answered", "link", 2, "Yes, through December."],
    ]);
    expect(isClosed(answered)).toBe(true);
    expect(turn(answered, later(2).getTime())).toBe("yours");
    expect(answered.moves.at(-1)).toMatchObject({ by: "them", via: "link" });
  });

  it("stops being news once the owner has seen the answer", () => {
    const answered = play(openExchange(ask, "a1", T0), [
      ["answered", "link", 2],
    ]);
    const seen = { ...answered, seenAt: later(3).toISOString() };
    expect(turn(seen, later(3).getTime())).toBe("nobody");
  });

  it("records an answer the owner heard elsewhere as the owner's word", () => {
    const answered = play(openExchange(ask, "a1", T0), [
      ["answered", "owner", 1, "They told me by phone it's filled."],
    ]);
    expect(answered.moves.at(-1)).toMatchObject({ by: "them", via: "owner" });
  });

  it("counts an answer as news even when it lands in the instant the owner last looked", () => {
    const answered = applyMove(
      openExchange(ask, "a1", T0),
      { did: "answered", note: "Yes." },
      "link",
      T0,
    );
    expect(turn(answered, T0.getTime())).toBe("yours");
  });

  it("starts as the owner's move while it is a draft", () => {
    const draft = openExchange({ ...ask, sent: false }, "a1", T0);
    expect(turn(draft, T0.getTime())).toBe("yours");
    expect(movesFor(draft, "owner")).toEqual(["sent", "withdrawn"]);
    expect(movesFor(draft, "link")).toEqual([]);
  });
});

describe("an agreement", () => {
  it("moves between the two sides until it is paid", () => {
    const sent = openExchange(agreement, "g1", T0);
    expect(turn(sent, T0.getTime())).toBe("theirs");
    const signed = play(sent, [["signed", "link", 1, "Dana Reyes"]]);
    expect(turn(signed, later(1).getTime())).toBe("yours");
    const delivered = play(signed, [["delivered", "owner", 10]]);
    expect(turn(delivered, later(10).getTime())).toBe("theirs");
    expect(payDue(delivered)).toBe(later(40).toISOString());
    const paid = play(delivered, [["paid", "link", 20]]);
    expect(isClosed(paid)).toBe(true);
  });

  it("comes back to the owner when payment is late", () => {
    const delivered = play(openExchange(agreement, "g1", T0), [
      ["signed", "link", 1],
      ["delivered", "owner", 10],
    ]);
    expect(isOverdue(delivered, later(39).getTime())).toBe(false);
    expect(isOverdue(delivered, later(41).getTime())).toBe(true);
    expect(turn(delivered, later(41).getTime())).toBe("yours");
  });

  it("lets the owner record a payment but never a signature", () => {
    const sent = openExchange(agreement, "g1", T0);
    expect(() => applyMove(sent, { did: "signed" }, "owner", later(1))).toThrow(
      ExchangeRuleError,
    );
    const delivered = play(sent, [
      ["signed", "link", 1],
      ["delivered", "owner", 2],
    ]);
    expect(movesFor(delivered, "owner")).toEqual(["paid"]);
  });
});

describe("the rules", () => {
  it("refuse any move after the end, and any move out of order", () => {
    const sent = openExchange(ask, "a1", T0);
    expect(() => applyMove(sent, { did: "paid" }, "link", later(1))).toThrow(
      "That can't happen at this point.",
    );
    const declined = play(sent, [["declined", "link", 1]]);
    expect(() =>
      applyMove(declined, { did: "answered" }, "link", later(2)),
    ).toThrow("This is already closed.");
  });

  it("let only Buffalo Projects expire an exchange", () => {
    const sent = openExchange(ask, "a1", T0);
    expect(() =>
      applyMove(sent, { did: "expired" }, "owner", later(60)),
    ).toThrow(ExchangeRuleError);
    expect(
      isClosed(applyMove(sent, { did: "expired" }, "system", later(60))),
    ).toBe(true);
  });

  it("give an application no link moves, because the employer answers elsewhere", () => {
    const sent = openExchange({ ...ask, kind: "application" }, "p1", T0);
    expect(movesFor(sent, "link")).toEqual([]);
    expect(movesFor(sent, "owner")).toEqual([
      "answered",
      "declined",
      "withdrawn",
    ]);
  });
});

describe("what the other side sees", () => {
  it("shows the question, who asked and what they can do, and no draft", () => {
    const sent = play(openExchange({ ...ask, sent: false }, "a1", T0), [
      ["sent", "owner", 1],
    ]);
    const view = linkView(sent, "Jacob");
    expect(view).toMatchObject({
      from: "Jacob",
      to: "Moog",
      subject: "Is Controls Engineer still open?",
      can: ["answered", "declined"],
      payDue: null,
    });
    expect(view.moves.map((move) => move.did)).toEqual(["sent"]);
  });
});

describe("a stored share", () => {
  it("is closed, nobody's move, and takes no move from anyone", () => {
    const stored: Exchange = {
      ...openExchange(ask, "s1", T0),
      kind: "share",
      subject: "Lakeside",
      with: { kind: "person", name: "Priya" },
    };
    expect(isClosed(stored)).toBe(true);
    expect(turn(stored, later(1).getTime())).toBe("nobody");
    expect(movesFor(stored, "owner")).toEqual([]);
    expect(movesFor(stored, "link")).toEqual([]);
    expect(() =>
      applyMove(stored, { did: "withdrawn" }, "owner", later(1)),
    ).toThrow(ExchangeRuleError);
  });
});
