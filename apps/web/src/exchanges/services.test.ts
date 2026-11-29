import { describe, expect, it } from "vitest";

import {
  applyMove,
  linkView,
  listedContents,
  openExchange,
  payDue,
} from "./core";
import { parseServices } from "./services";
import { linkWords } from "./ui/linkWords";

describe("parseServices", () => {
  it("reads one service per line with its value at the end, and adds them up", () => {
    expect(
      parseServices(
        "Booking page $1,200\n\nTwo training sessions - 300\nHosting setup: 99.50",
      ),
    ).toEqual({
      services: [
        { what: "Booking page", valueCents: 120_000 },
        { what: "Two training sessions", valueCents: 30_000 },
        { what: "Hosting setup", valueCents: 9_950 },
      ],
      totalCents: 159_950,
    });
  });

  it("refuses a line with no amount instead of guessing", () => {
    expect(parseServices("Booking page $1,200\nSupport as needed")).toEqual({
      badLine: "Support as needed",
    });
  });
});

const T0 = new Date("2026-11-10T15:00:00.000Z");
const full = openExchange(
  {
    kind: "agreement",
    subject: "Booking page for the shop",
    with: { kind: "person", name: "Dana Reyes" },
    terms: {
      work: "A booking page.",
      amountCents: 150_000,
      payWithinDays: 30,
      services: [
        { what: "Booking page", valueCents: 120_000 },
        { what: "Training", valueCents: 30_000 },
      ],
      rate: "Fixed fee, by bank transfer.",
      payBy: "2026-12-15",
      submitBy: "2026-12-01",
      workerAddress: "12 Elm St, Buffalo NY 14201",
    },
    sent: true,
  },
  "g1",
  T0,
);

describe("an agreement with the listed contents", () => {
  it("is due on its fixed date, whatever day it was delivered", () => {
    expect(payDue(full)).toBe("2026-12-15T23:59:59.000Z");
  });

  it("counts the hiring party's address once they have signed with one", () => {
    expect(listedContents(full).missing).toEqual([]);
    const bare = applyMove(full, { did: "signed", note: "Dana" }, "link", T0);
    expect(listedContents(bare).missing).toEqual([
      "both names and mailing addresses",
    ]);
    const withAddress = applyMove(
      full,
      { did: "signed", note: "Dana", address: "9 Oak Ave, Buffalo NY" },
      "link",
      T0,
    );
    expect(listedContents(withAddress).missing).toEqual([]);
    expect(linkWords(linkView(withAddress, "Jacob")).terms).toEqual([
      "Booking page: $1,200.",
      "Training: $300.",
      "$1,500 in all. Fixed fee, by bank transfer.",
      "Paid by Dec 15.",
      "Jacob sends the list of completed work by Dec 1.",
      "Jacob: 12 Elm St, Buffalo NY 14201",
      "Dana Reyes: 9 Oak Ave, Buffalo NY",
    ]);
  });

  it("says plainly which listed contents a one-line agreement leaves out", () => {
    const short = openExchange(
      {
        kind: "agreement",
        subject: "Logo",
        with: { kind: "person", name: "Dana" },
        terms: { work: "A logo.", amountCents: 40_000, payWithinDays: 30 },
        sent: true,
      },
      "g2",
      T0,
    );
    expect(linkWords(linkView(short, "Jacob")).contents).toBe(
      "New York’s law lists five things for a freelance contract. This one states when payment is due, and not both names and mailing addresses, each service and its value, the rate and how it is paid and the day to send the list of completed work.",
    );
  });

  it("keeps an address off any move but a signature", () => {
    const answered = applyMove(
      openExchange(
        {
          kind: "question",
          subject: "Open?",
          with: { kind: "person", name: "Dana" },
          sent: true,
        },
        "a1",
        T0,
      ),
      { did: "answered", note: "Yes", address: "9 Oak Ave" },
      "link",
      T0,
    );
    expect(answered.moves.at(-1)?.address).toBeUndefined();
  });
});
