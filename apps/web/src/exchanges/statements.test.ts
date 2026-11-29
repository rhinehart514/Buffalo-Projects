import { describe, expect, it } from "vitest";

import { applyMove, openExchange } from "./core";
import { exchangeStatements } from "./statements";

const T0 = new Date("2026-11-10T15:00:00.000Z");
const T1 = new Date("2026-11-12T15:00:00.000Z");
const T2 = new Date("2026-11-20T15:00:00.000Z");
const T3 = new Date("2026-11-28T15:00:00.000Z");

const ask = openExchange(
  {
    kind: "question",
    subject: "Is Controls Engineer still open?",
    with: { kind: "organization", name: "Moog" },
    sent: true,
  },
  "a1",
  T0,
);
const agreement = openExchange(
  {
    kind: "agreement",
    subject: "Booking page for the shop.",
    with: { kind: "person", name: "Dana Reyes" },
    terms: { work: "A booking page.", amountCents: 150_000, payWithinDays: 30 },
    sent: true,
  },
  "g1",
  T0,
);

describe("exchangeStatements", () => {
  it("says nothing while an ask is unanswered", () => {
    expect(exchangeStatements(ask)).toEqual([]);
  });

  it("quotes the other side's answer, with them standing behind it", () => {
    const answered = applyMove(
      ask,
      { did: "answered", note: "Yes, through December." },
      "link",
      T1,
    );
    expect(exchangeStatements(answered)).toEqual([
      expect.objectContaining({
        id: "exchange:a1#answer",
        says: "Is Controls Engineer still open? Moog said Nov 12: Yes, through December.",
        standsBehind: "Moog",
        source: "exchange",
        saidAt: T1.getTime(),
      }),
    ]);
  });

  it("puts the owner behind an answer the owner recorded", () => {
    const answered = applyMove(
      ask,
      { did: "answered", note: "Filled." },
      "owner",
      T1,
    );
    expect(exchangeStatements(answered)[0]?.standsBehind).toBe("You");
  });

  it("turns a signed, paid agreement into a tie and a piece of work", () => {
    const paid = applyMove(
      applyMove(
        applyMove(agreement, { did: "signed" }, "link", T1),
        { did: "delivered" },
        "owner",
        T2,
      ),
      { did: "paid" },
      "link",
      T3,
    );
    expect(
      exchangeStatements(paid).map(({ kind, says, standsBehind }) => ({
        kind,
        says,
        standsBehind,
      })),
    ).toEqual([
      {
        kind: "tie",
        says: "Worked with Dana Reyes on Booking page for the shop.",
        standsBehind: "Dana Reyes",
      },
      {
        kind: "work",
        says: "Booking page for the shop: delivered and paid, $1,500.",
        standsBehind: "Dana Reyes",
      },
    ]);
  });

  it("keeps applications off the Record", () => {
    const application = openExchange(
      {
        kind: "application",
        subject: "Controls Engineer",
        with: { kind: "organization", name: "Moog" },
        sent: true,
      },
      "p1",
      T0,
    );
    expect(
      exchangeStatements(
        applyMove(
          application,
          { did: "answered", note: "Interview." },
          "owner",
          T1,
        ),
      ),
    ).toEqual([]);
  });
});
