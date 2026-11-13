import { describe, expect, it } from "vitest";

import {
  draftAgreement,
  NO_FIELDS,
  type AgreementFields,
} from "./agreementModel";

const fields = (over: Partial<AgreementFields>): AgreementFields => ({
  ...NO_FIELDS,
  ...over,
});

const ready = fields({
  work: "Rebuild the booking page",
  services: "Booking page $1,200.50\nTwo training sessions - 300",
});

describe("writing an agreement", () => {
  it("sells goods: items with how many, a delivery day, and no freelance list", () => {
    const draft = draftAgreement(
      "Hertel Street Market",
      fields({
        for: "goods",
        work: "Printed market totes",
        services: "60 printed totes $540",
        deliverBy: "2026-12-01",
        // Typed before switching to goods: not carried into a sale.
        rate: "Hourly",
        address: "12 Grant St",
      }),
    );
    expect(draft.problem).toBeNull();
    expect(draft.contents).toBeNull();
    expect(draft.total).toBe("$540");
    expect(draft.open?.terms).toEqual({
      for: "goods",
      work: "Printed market totes",
      amountCents: 54_000,
      payWithinDays: 30,
      services: [{ what: "60 printed totes", valueCents: 54_000 }],
      deliverBy: "2026-12-01",
    });
  });

  it("waits quietly until there is work and a service", () => {
    expect(draftAgreement("Dana Reyes", NO_FIELDS)).toMatchObject({
      open: null,
      problem: null,
      total: null,
    });
    expect(
      draftAgreement("Dana Reyes", fields({ work: "Rebuild it" })),
    ).toMatchObject({ open: null, problem: null });
  });

  it("opens it sent, with the services added up in whole cents and 30 days to pay", () => {
    const draft = draftAgreement("Dana Reyes", ready);
    expect(draft.problem).toBeNull();
    expect(draft.total).toBe("$1,500.50");
    expect(draft.open).toMatchObject({
      kind: "agreement",
      subject: "Rebuild the booking page",
      with: { kind: "person", name: "Dana Reyes" },
      sent: true,
      terms: {
        work: "Rebuild the booking page",
        amountCents: 150_050,
        payWithinDays: 30,
        services: [
          { what: "Booking page", valueCents: 120_050 },
          { what: "Two training sessions", valueCents: 30_000 },
        ],
      },
    });
    expect(draft.open?.about).toBeUndefined();
  });

  it("refuses a line with no amount and shows it, never guessing", () => {
    const draft = draftAgreement(
      "Dana Reyes",
      fields({ ...ready, services: "Booking page 1200\nTraining sessions" }),
    );
    expect(draft.open).toBeNull();
    expect(draft.problem).toBe(
      "Put an amount at the end of “Training sessions”.",
    );
  });

  it("takes a pay-by date in place of days, and the other optional terms as typed", () => {
    const draft = draftAgreement(
      "Dana Reyes",
      fields({
        ...ready,
        days: "",
        payBy: "2026-12-15",
        rate: " Fixed fee, by bank transfer ",
        submitBy: "2026-12-01",
        address: "12 Elm St, Buffalo NY",
        projectId: "me/puckapi",
      }),
    );
    expect(draft.problem).toBeNull();
    expect(draft.open?.about).toEqual({ projectId: "me/puckapi" });
    expect(draft.open?.terms).toMatchObject({
      payBy: "2026-12-15",
      rate: "Fixed fee, by bank transfer",
      submitBy: "2026-12-01",
      workerAddress: "12 Elm St, Buffalo NY",
    });
  });

  it("asks for whole days when there is no date", () => {
    for (const days of ["", "0", "2.5", "121", "soon"]) {
      expect(
        draftAgreement("Dana Reyes", fields({ ...ready, days })),
      ).toMatchObject({
        open: null,
        problem: "Pay within a whole number of days, 1 to 120.",
      });
    }
  });

  it("says which of the five listed contents it states and which it leaves out", () => {
    expect(draftAgreement("Dana Reyes", ready).contents).toEqual({
      stated: ["each service and its value", "when payment is due"],
      missing: [
        "both names and mailing addresses",
        "the rate and how it is paid",
        "the day to send the list of completed work",
      ],
    });
    expect(
      draftAgreement(
        "Dana Reyes",
        fields({
          ...ready,
          rate: "Fixed fee",
          submitBy: "2026-12-01",
          address: "12 Elm St",
        }),
      ).contents.missing,
    ).toEqual([]);
  });
});
