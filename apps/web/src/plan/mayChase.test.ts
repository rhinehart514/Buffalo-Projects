import { describe, expect, it } from "vitest";

import { mayChase } from "./mayChase";

import type { StepRule } from "@/openings/steps/contracts";

/** Made-up pages: what they say is not what any office says. */
const said = (quote: string) => ({
  text: "Allow 20 days",
  source: { quote, url: "https://office.test", checkedAt: "2026-12-20" },
});
const page = (quote: string): StepRule => ({
  id: "permit",
  title: "Get a permit",
  organization: "An office",
  products: ["crafts"],
  way: "any",
  effect: "do",
  place: null,
  after: [],
  who: null,
  cost: null,
  wait: { days: 20, means: "up-to", ...said(quote) },
  what: said("You need this permit to sell"),
  applyUrl: null,
  contacts: [],
});
/** Sent 147 days before. */
const chase = (quote: string) =>
  mayChase(page(quote), "2026-08-01", "2026-12-26");

describe("asking where a late one stands", () => {
  it.each([
    "Applicants should not call to check status of an application.",
    "You must not contact the office about pending applications.",
    "No phone calls about application status, please.",
    "We cannot respond to status inquiries.",
    "Kindly avoid calling about your application.",
    "Please do not follow up on your application.",
    "Allow 20 days. Please do NOT reach out about the status of it",
    "Please don’t email us about your application",
    "Do not call us, we will call you.",
    "Refrain from contacting staff while your application is under review.",
    "Status requests won't be answered.",
    "We are unable to provide updates on pending applications.",
    "Calling will only delay your application.",
    "Please wait to hear from us before contacting the office.",
    "If you have already applied, do not call.",
    "If you have applied do not call.",
    "If you have not heard from us please do not call.",
    "If you do not hear from us in 20 days, do not call; we are still working.",
    "Please allow 20 days for review and do not call.",
    "Do not call as we reply within 20 days.",
    "We do not discuss applications by phone.",
    "Inquiries are not accepted by email.",
    "Applicants should not, under any circumstances, call.",
    "Please do not\ncall the office.",
    "Do not contact us unless we contact you.",
    "Phone calls slow down processing.",
    "Applicants are asked to refrain from calling.",
    "We do not give out information about pending applications.",
    "Do not check the progress of your application.",
    "Do not bother staff while they review.",
  ])("is never suggested when its page says: %s", (quote) => {
    expect(chase(quote)).toBe(false);
  });

  it.each([
    "Please allow 16 weeks. If you don't hear from us by then, call us.",
    "If you do not hear back in 20 days, please contact us.",
    "If you have not heard from us in 20 days please call the office.",
    "Call us if you haven’t received your certificate.",
    "Should you not hear from us, contact the office.",
    "If your permit is not here in 20 days, call us.",
    "Please don’t hesitate to call with questions.",
    "Do not start selling without contacting the office.",
    "We will not contact you until the review is over.",
    "Applications are not accepted by email.",
    "If we have not contacted you in 20 days, call us.",
    "If there is a delay, contact us.",
    "Food contact surfaces must not be wood.",
    "There is no fee. Contact the office with questions.",
    "Please allow up to 16 weeks to review the request.",
  ])("is fine when its page says: %s", (quote) => {
    expect(chase(quote)).toBe(true);
  });

  it.each([
    "Do not call until 16 weeks have passed.",
    "Please do not contact us before 12-16 weeks.",
    "Do not ask for status unless it has been more than 16 weeks.",
    "Please wait 16 weeks before calling.",
    "Do not call within the first 16 weeks.",
  ])("waits as long as its page says: %s", (quote) => {
    expect(mayChase(page(quote), "2026-09-05", "2026-12-26")).toBe(false);
    expect(mayChase(page(quote), "2026-09-04", "2026-12-26")).toBe(true);
  });
});
