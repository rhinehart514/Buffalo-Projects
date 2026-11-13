// An agreement as the owner writes it: the text fields of the form become the
// exchange that is opened, or the one thing in the way. Pure, so the form
// holds no rules and the same words are tested once.

import {
  openExchangeSchema,
  type AgreementFor,
  type AgreementTerms,
  type OpenExchange,
} from "@/exchanges/contracts";
import { listedContents, money } from "@/exchanges/core";
import { parseServices } from "@/exchanges/services";

/** The days a payment is due after delivery when nobody says otherwise. */
export const PAY_WITHIN_DAYS = 30;

/** What the form holds, exactly as typed. */
export interface AgreementFields {
  /** Work done for them, or goods they buy. */
  readonly for: AgreementFor;
  readonly work: string;
  /** One service (or one item, with how many) per line, each ending in its amount. */
  readonly services: string;
  readonly days: string;
  /** A fixed payment date, used instead of days after delivery. */
  readonly payBy: string;
  readonly rate: string;
  readonly submitBy: string;
  readonly address: string;
  /** For goods: the day they are handed over. */
  readonly deliverBy: string;
  /** A project it is about, or nothing. */
  readonly projectId: string;
}

export const NO_FIELDS: AgreementFields = {
  for: "work",
  work: "",
  services: "",
  days: String(PAY_WITHIN_DAYS),
  payBy: "",
  rate: "",
  submitBy: "",
  address: "",
  deliverBy: "",
  projectId: "",
};

export interface AgreementDraft {
  /** What to send, once everything it needs is there. */
  readonly open: OpenExchange | null;
  /** What is wrong, in words, when something typed can't be used. */
  readonly problem: string | null;
  /** The services added up, once there are some. */
  readonly total: string | null;
  /**
   * Which of the contents New York's freelance law lists this states, and which
   * it leaves out. Null for goods, which that law doesn't cover.
   */
  readonly contents: ReturnType<typeof listedContents> | null;
}

/** Days after delivery, as the form holds them: a whole number from 1 to 120. */
function daysOf(text: string): number | null {
  const days = Number(text.trim());
  return Number.isInteger(days) && days >= 1 && days <= 120 ? days : null;
}

export function draftAgreement(
  to: string,
  fields: AgreementFields,
): AgreementDraft {
  const text = (value: string) => value.trim() || undefined;
  const work = text(fields.work);
  const listed = parseServices(fields.services);
  const days = daysOf(fields.days);
  const services = "badLine" in listed ? [] : listed.services;
  const cents = "badLine" in listed ? 0 : listed.totalCents;
  const goods = fields.for === "goods";
  // Goods carry a delivery day; the freelance fields belong to work only.
  const terms: AgreementTerms | undefined = !work
    ? undefined
    : goods
      ? {
          for: "goods",
          work,
          amountCents: cents,
          payWithinDays: days ?? PAY_WITHIN_DAYS,
          services: services.length > 0 ? services : undefined,
          payBy: text(fields.payBy),
          deliverBy: text(fields.deliverBy),
        }
      : {
          for: "work",
          work,
          amountCents: cents,
          payWithinDays: days ?? PAY_WITHIN_DAYS,
          services: services.length > 0 ? services : undefined,
          rate: text(fields.rate),
          payBy: text(fields.payBy),
          submitBy: text(fields.submitBy),
          workerAddress: text(fields.address),
        };
  const contents = goods ? null : listedContents({ terms, moves: [] });
  const total = services.length > 0 ? money(cents) : null;
  // A bad line is refused and shown, never guessed at.
  if ("badLine" in listed) {
    return {
      open: null,
      problem: `Put an amount at the end of “${listed.badLine}”.`,
      total,
      contents,
    };
  }
  if (!terms || services.length === 0) {
    return { open: null, problem: null, total, contents };
  }
  if (!text(fields.payBy) && days === null) {
    return {
      open: null,
      problem: "Pay within a whole number of days, 1 to 120.",
      total,
      contents,
    };
  }
  const input = openExchangeSchema.safeParse({
    kind: "agreement",
    subject: work,
    with: { kind: "person", name: to },
    about: fields.projectId ? { projectId: fields.projectId } : undefined,
    terms,
    sent: true,
  });
  return input.success
    ? { open: input.data, problem: null, total, contents }
    : {
        open: null,
        problem: "Check the dates and the lengths.",
        total,
        contents,
      };
}
