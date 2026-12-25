import { describe, expect, it } from "vitest";

import {
  FORWARDED_NEWSLETTER_HTML,
  PLAIN_TEXT_TIP,
} from "./__fixtures__/emails";
import { cleanLink, decodeHtml, sanitizeEmail } from "./sanitize";
import { cleanSubject } from "./text";

describe("email sanitizing", () => {
  const { markdown, subject } = sanitizeEmail({
    subject: "Fwd: October at the shop",
    html: FORWARDED_NEWSLETTER_HTML,
    text: null,
  });

  it("keeps the event content", () => {
    expect(subject).toBe("October at the shop");
    expect(markdown).toContain("## Laser Cutting Basics");
    expect(markdown).toContain(
      "Saturday, October 24, 2026, 10:00 AM to 12:00 PM",
    );
    expect(markdown).toContain("Location: 100 Example Street, Buffalo, NY");
  });

  it("strips tracking parameters, pixels, and hidden click trackers", () => {
    expect(markdown).toContain(
      "[Register here](https://www.eventbrite.com/e/laser-basics-123?aff=lakeside)",
    );
    expect(markdown).not.toMatch(
      /utm_|mc_eid|list-manage|track\/open|mailchi\.mp/,
    );
    expect(markdown).toContain("Read our blog");
    expect(markdown).not.toContain("![");
  });

  it("removes unsubscribe links and the footer block", () => {
    expect(markdown).not.toMatch(
      /unsubscribe|preferences|mailing address|copyright|receiving this|in your browser/i,
    );
  });

  it("removes the forwarder's note, the forward header, and contact details", () => {
    expect(markdown).not.toMatch(
      /Pat Example|pat@example\.com|716-555-0100|Forwarded message|^From:/im,
    );
    expect(markdown).not.toMatch(/hello@lakeside-makers/);
    expect(markdown).toContain("[email removed]");
  });

  it("handles plain-text forwards and links bare URLs", () => {
    const tip = sanitizeEmail({
      subject: "Fwd: Founder breakfast",
      html: null,
      text: PLAIN_TEXT_TIP,
    });
    expect(tip.markdown).toContain("Founder Breakfast");
    expect(tip.markdown).toContain(
      "[https://lu.ma/founder-breakfast](https://lu.ma/founder-breakfast)",
    );
    expect(tip.markdown).not.toMatch(
      /someone@example\.com|Original Message|utm_/,
    );
  });

  it("unwraps click wrappers and drops non-web links", () => {
    expect(
      cleanLink(
        "https://www.google.com/url?q=https%3A%2F%2Flu.ma%2Fx%3Futm_source%3Dy&sa=D",
      ),
    ).toBe("https://lu.ma/x");
    expect(cleanLink("mailto:a@b.c")).toBeNull();
    expect(cleanLink("https://ct.sendgrid.net/ls/click?upn=abc")).toBeNull();
    expect(cleanLink("https://example.org/unsubscribe?id=1")).toBeNull();
    expect(cleanLink("http://example.org/e?fbclid=1#top")).toBe(
      "https://example.org/e",
    );
  });

  it("decodes data-URI HTML and cleans subjects", () => {
    expect(
      decodeHtml(
        `data:text/html;base64,${Buffer.from("<p>Hi</p>").toString("base64")}`,
      ),
    ).toBe("<p>Hi</p>");
    expect(decodeHtml("data:text/html,%3Cp%3EHi%3C%2Fp%3E")).toBe("<p>Hi</p>");
    expect(cleanSubject("RE: Fwd: FW: Pitch night for a@b.co")).toBe(
      "Pitch night for [email removed]",
    );
  });
});
