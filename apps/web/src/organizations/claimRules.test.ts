import { describe, expect, it } from "vitest";

import { claimsAtOnce, grantsOnDomain, instantClaimDomain } from "./claimRules";

describe("grantsOnDomain", () => {
  it("grants an address on the site's domain or a subdomain of it", () => {
    expect(grantsOnDomain("jane@moog.com", "moog.com")).toBe(true);
    expect(grantsOnDomain("jane@careers.moog.com", "moog.com")).toBe(true);
  });

  it("never grants an address on a parent of the site's domain", () => {
    expect(grantsOnDomain("jane@moog.com", "careers.moog.com")).toBe(false);
    expect(grantsOnDomain("student@buffalo.edu", "cse.buffalo.edu")).toBe(
      false,
    );
  });

  it("sends schools, governments and shared hosts to review", () => {
    expect(grantsOnDomain("student@buffalo.edu", "buffalo.edu")).toBe(false);
    expect(grantsOnDomain("clerk@erie.gov", "erie.gov")).toBe(false);
    expect(grantsOnDomain("a@shop.myshopify.com", "shop.myshopify.com")).toBe(
      false,
    );
  });

  it("grants nothing without a known site or a real address", () => {
    expect(grantsOnDomain("jane@moog.com", null)).toBe(false);
    expect(grantsOnDomain("jane", "moog.com")).toBe(false);
    expect(grantsOnDomain("jane@notmoog.com", "moog.com")).toBe(false);
  });
});

describe("claimsAtOnce", () => {
  it("takes the Organization's domain and its subdomains", () => {
    expect(
      claimsAtOnce("a@lakesiderobotics.com", "https://lakesiderobotics.com"),
    ).toBe(true);
    expect(
      claimsAtOnce(
        "a@hr.lakesiderobotics.com",
        "https://www.lakesiderobotics.com",
      ),
    ).toBe(true);
  });

  it("never takes a shared mailbox, even when the website sits on it", () => {
    expect(claimsAtOnce("a@gmail.com", "https://lakesiderobotics.com")).toBe(
      false,
    );
    expect(claimsAtOnce("a@gmail.com", "https://gmail.com")).toBe(false);
  });

  it("never takes a lookalike domain", () => {
    expect(
      claimsAtOnce("a@notlakesiderobotics.com", "https://lakesiderobotics.com"),
    ).toBe(false);
  });
});

describe("a website on a shared mailbox", () => {
  it.each(["gmail.com", "outlook.com", "me.com", "proton.me"])(
    "sends %s to review from the page, the reply link and what the page says",
    (domain) => {
      expect(claimsAtOnce(`a@${domain}`, `https://www.${domain}`)).toBe(false);
      expect(grantsOnDomain(`a@${domain}`, domain)).toBe(false);
      expect(instantClaimDomain(`https://${domain}`)).toBeNull();
    },
  );

  it("still grants a domain that only ends like one", () => {
    expect(instantClaimDomain("https://acme.com")).toBe("acme.com");
    expect(claimsAtOnce("a@acme.com", "https://acme.com")).toBe(true);
  });
});
