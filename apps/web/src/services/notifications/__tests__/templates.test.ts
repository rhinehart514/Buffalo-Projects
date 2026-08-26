import { describe, expect, it } from "vitest";

import { renderTemplate } from "../templates";
import type { TemplateKey } from "../types";

const templateCases = [
  "transactional.emailVerify",
  "transactional.passwordReset",
  "transactional.inviteOrg",
  "vouch.thankYou",
  "vouch.received",
  "view.notification",
  "coach.draftsPending",
  "digest.weeklyBuilder",
  "cohort.interestVerify",
  "cohort.interestConfirmed",
  "cohort.interestResubscribed",
  "inbound.ack",
] as const satisfies readonly TemplateKey[];

const templateData = {
  verifyUrl: "https://example.com/verify",
  resetUrl: "https://example.com/reset",
  orgName: "Example Org",
  inviterName: "Example Inviter",
  acceptUrl: "https://example.com/accept",
  builderName: "Example Builder",
  profileUrl: "https://example.com/profile",
  voucherName: "Example Voucher",
  vouchMessage: "Example message",
  viewCount: 2,
  draftCount: 2,
  dashboardUrl: "https://example.com/dashboard",
  vouchCount: 2,
  confirmUrl: "https://example.com/confirm",
  removeUrl: "https://example.com/remove",
};

describe("notification template destinations", () => {
  it("links authenticated notification preferences to the live settings route", () => {
    const rendered = renderTemplate("inbound.ack", "email", {});

    expect(rendered.html).toContain(
      'href="https://buffaloprojects.com/app/settings"',
    );
    expect(rendered.html).not.toContain("/settings/notifications");
  });

  it.each(templateCases)("renders %s as a complete email", (template) => {
    const rendered = renderTemplate(template, "email", templateData);

    expect(rendered.subject).toBeTruthy();
    expect(rendered.html).toContain("<!DOCTYPE html>");
    expect(rendered.html).toContain("Buffalo Projects");
    expect(rendered.text).toBeTruthy();
    expect(rendered.html).not.toContain("${");
  });

  it("escapes dynamic HTML values while retaining their plain-text meaning", () => {
    const rendered = renderTemplate("transactional.inviteOrg", "email", {
      orgName: '<script>alert("x")</script>',
      inviterName: "A & B",
      acceptUrl: "https://example.com/accept?a=1&b=2",
    });

    expect(rendered.html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(rendered.html).toContain("A &amp; B");
    expect(rendered.html).toContain("accept?a=1&amp;b=2");
    expect(rendered.html).not.toContain("<script>");
    expect(rendered.text).toContain('<script>alert("x")</script>');
  });

  it("uses singular wording for one item and a useful empty state for a quiet digest", () => {
    const singular = renderTemplate("digest.weeklyBuilder", "email", {
      builderName: "Builder",
      viewCount: 1,
      vouchCount: 1,
      profileUrl: "https://example.com/profile",
    });
    const empty = renderTemplate("digest.weeklyBuilder", "email", {
      builderName: "Builder",
      viewCount: 0,
      vouchCount: 0,
      profileUrl: "https://example.com/profile",
    });

    expect(singular.html).toContain("<strong>1</strong>");
    expect(singular.html).toContain("profile view</span>");
    expect(singular.html).toContain("new vouch</span>");
    expect(singular.html).not.toContain("profile views</span>");
    expect(singular.html).not.toContain("new vouches</span>");
    expect(empty.html).toContain("Keep building");
    expect(empty.html).not.toContain("${EMAIL");
  });
});
