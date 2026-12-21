// @vitest-environment node
import { describe, expect, it } from "vitest";

import { claimsAtOnce, organizationDomains } from "./workEmail";

import { EMPLOYER_WEBSITES } from "@/data/employerWebsites";
import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";

const robotics = (canonicalWebsite: string | null) => ({
  displayName: "Lakeside Robotics",
  canonicalWebsite,
});
const gti = { displayName: "GTI Fabrication", canonicalWebsite: null };

describe("claimsAtOnce", () => {
  it("takes the Organization's domain and its subdomains", () => {
    const site = robotics("https://www.lakesiderobotics.com");
    expect(claimsAtOnce("a@lakesiderobotics.com", site)).toBe(true);
    expect(claimsAtOnce("a@hr.lakesiderobotics.com", site)).toBe(true);
  });

  it("takes a reviewed employer's domain on a page nobody keeps", () => {
    expect(claimsAtOnce("maria@gtifabrication.com", gti)).toBe(true);
    expect(claimsAtOnce("maria@gti-fabrication.com", gti)).toBe(false);
    expect(claimsAtOnce("maria@gtifabrication.com.example.net", gti)).toBe(
      false,
    );
  });

  it("goes by the website the team set once there is one", () => {
    const moved = { ...gti, canonicalWebsite: "https://gti.example.net" };
    expect(claimsAtOnce("maria@gtifabrication.com", moved)).toBe(false);
  });

  it("never takes a shared mailbox, even when the website sits on it", () => {
    expect(
      claimsAtOnce("a@gmail.com", robotics("https://lakesiderobotics.com")),
    ).toBe(false);
    expect(claimsAtOnce("a@gmail.com", robotics("https://gmail.com"))).toBe(
      false,
    );
  });

  it("never takes a lookalike domain", () => {
    expect(
      claimsAtOnce(
        "a@notlakesiderobotics.com",
        robotics("https://lakesiderobotics.com"),
      ),
    ).toBe(false);
  });

  it("promises nothing at once on a school's domain", () => {
    expect(organizationDomains(robotics("https://www.example.edu"))).toEqual(
      [],
    );
  });
});

describe("the reviewed employer websites", () => {
  it("each grant on their own domain, and none opted out", () => {
    for (const [displayName, domains] of Object.entries(EMPLOYER_WEBSITES)) {
      expect(
        organizationDomains({ displayName, canonicalWebsite: null }),
        displayName,
      ).toEqual(domains);
      expect(isEmployerNameOptedOut(displayName), displayName).toBe(false);
    }
  });

  it("never give one domain to two employers", () => {
    const domains = Object.values(EMPLOYER_WEBSITES).flat();
    expect(new Set(domains).size).toBe(domains.length);
  });
});
