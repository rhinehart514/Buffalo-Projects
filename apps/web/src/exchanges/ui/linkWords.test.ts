import { describe, expect, it } from "vitest";

import { applyMove, linkView, openExchange } from "../core";

import { linkWords } from "./linkWords";

const at = (day: number) => new Date(Date.UTC(2026, 10, day, 15));

const agreement = openExchange(
  {
    kind: "agreement",
    subject: "Booking page for the shop",
    with: { kind: "person", name: "Dana Reyes" },
    terms: { work: "A booking page.", amountCents: 150_000, payWithinDays: 30 },
    sent: true,
  },
  "g1",
  at(10),
);

describe("linkWords", () => {
  it("asks an unsigned reader to sign and states the terms in full", () => {
    expect(linkWords(linkView(agreement, "Jacob"))).toMatchObject({
      label: "An agreement between Jacob and Dana Reyes",
      terms: [
        "A booking page.",
        "$1,500 in all.",
        "Paid within 30 days of delivery.",
      ],
      history: [],
      now: "Sign to agree, or decline.",
    });
  });

  it("tells the story so far and names the payment date once delivered", () => {
    const delivered = applyMove(
      applyMove(
        agreement,
        { did: "signed", note: "Dana Reyes" },
        "link",
        at(11),
      ),
      { did: "delivered" },
      "owner",
      at(20),
    );
    const words = linkWords(linkView(delivered, "Jacob"));
    expect(words.history).toEqual([
      "Signed Nov 11 by Dana Reyes.",
      "Jacob marked it delivered Nov 20.",
    ]);
    expect(words.now).toBe("Payment of $1,500 is due Dec 20.");
  });

  it("states a sale of goods with its delivery day and no freelance list", () => {
    const sale = openExchange(
      {
        kind: "agreement",
        subject: "Printed market totes",
        with: { kind: "person", name: "Hertel Street Market" },
        terms: {
          for: "goods",
          work: "Printed market totes",
          amountCents: 54_000,
          payWithinDays: 30,
          services: [{ what: "60 printed totes", valueCents: 54_000 }],
          deliverBy: "2026-12-01",
        },
        sent: true,
      },
      "g2",
      at(10),
    );
    const words = linkWords(linkView(sale, "Marcus"));
    expect(words.terms).toEqual([
      "60 printed totes: $540.",
      "$540 in all.",
      "Paid within 30 days of delivery.",
      "Marcus delivers by Dec 1.",
    ]);
    expect(words.contents).toBeNull();
    const signed = applyMove(
      sale,
      { did: "signed", note: "Hertel Street Market" },
      "link",
      at(11),
    );
    expect(linkWords(linkView(signed, "Marcus")).now).toBe(
      "Marcus will mark it delivered here when it is handed over.",
    );
  });

  it("says nothing more is needed once it is over", () => {
    const ask = openExchange(
      {
        kind: "question",
        subject: "Is Controls Engineer still open?",
        with: { kind: "organization", name: "Moog" },
        sent: true,
      },
      "a1",
      at(10),
    );
    const answered = applyMove(
      ask,
      { did: "answered", note: "Yes, through December." },
      "link",
      at(12),
    );
    expect(linkWords(linkView(answered, "Jacob"))).toMatchObject({
      label: "Jacob is asking Moog",
      history: ["Moog answered Nov 12: Yes, through December."],
      now: "Nothing more is needed here.",
    });
  });
});
