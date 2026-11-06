import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { isSafeUrl, normalizeSafeUrl } from "@/lib/http/collectionUrl";

describe("normalizeSafeUrl", () => {
  it("accepts official HTTPS links, strips fragments, and normalizes defaults", () => {
    expect(
      normalizeSafeUrl(" HTTPS://Careers.Buffalo.edu:443/jobs/123#apply "),
    ).toBe("https://careers.buffalo.edu/jobs/123");
    expect(isSafeUrl("https://careers.buffalo.edu/jobs/123")).toBe(true);
  });

  it("rejects non-HTTPS schemes and credential-bearing URLs", () => {
    const unsafe = [
      "http://example.com/jobs/1",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "file:///etc/passwd",
      "https://user:password@example.com/jobs/1",
      "https://user%40example.com@example.com/jobs/1",
    ];

    for (const value of unsafe) {
      expect(normalizeSafeUrl(value), value).toBeNull();
      expect(isSafeUrl(value), value).toBe(false);
    }
  });

  it("rejects localhost, loopback, private, link-local, and reserved IPv4 forms", () => {
    const unsafeHosts = [
      "https://localhost/jobs/1",
      "https://jobs.localhost/jobs/1",
      "https://localhost./jobs/1",
      "https://127.0.0.1/jobs/1",
      "https://127.1/jobs/1",
      "https://2130706433/jobs/1",
      "https://0x7f000001/jobs/1",
      "https://0177.0.0.1/jobs/1",
      "https://10.0.0.8/jobs/1",
      "https://172.16.0.8/jobs/1",
      "https://192.168.1.8/jobs/1",
      "https://169.254.10.8/jobs/1",
      "https://100.64.0.8/jobs/1",
      "https://192.0.2.8/jobs/1",
      "https://198.18.0.8/jobs/1",
      "https://203.0.113.8/jobs/1",
      "https://224.0.0.8/jobs/1",
      "https://0.0.0.0/jobs/1",
    ];

    for (const value of unsafeHosts) {
      expect(normalizeSafeUrl(value), value).toBeNull();
    }
  });

  it("rejects IPv6 loopback, link-local, ULA, mapped-private, and documentation hosts", () => {
    const unsafeHosts = [
      "https://[::]/jobs/1",
      "https://[::1]/jobs/1",
      "https://[fe80::1]/jobs/1",
      "https://[febf::1]/jobs/1",
      "https://[fc00::1]/jobs/1",
      "https://[fd12:3456::1]/jobs/1",
      "https://[::ffff:127.0.0.1]/jobs/1",
      "https://[::ffff:c0a8:0101]/jobs/1",
      "https://[2001:db8::1]/jobs/1",
      "https://[ff02::1]/jobs/1",
      "https://[fe80::1%25eth0]/jobs/1",
    ];

    for (const value of unsafeHosts) {
      expect(normalizeSafeUrl(value), value).toBeNull();
    }
    expect(normalizeSafeUrl("https://[2001:4860:4860::8888]/jobs/1")).toBe(
      "https://[2001:4860:4860::8888]/jobs/1",
    );
  });

  it("rejects invalid ports and malformed host encodings", () => {
    const unsafe = [
      "https://example.com:0/jobs/1",
      "https://example.com:65536/jobs/1",
      "https://example.com:not-a-port/jobs/1",
      "https://127.0.0.1%2e/jobs/1",
      "https://%6cocalhost/jobs/1",
      "https://example.com%00.evil/jobs/1",
    ];

    for (const value of unsafe) {
      expect(normalizeSafeUrl(value), value).toBeNull();
    }
  });

  it("resolves relative links only from a safe HTTPS base", () => {
    const baseUrl = "https://careers.example.com/teams/buffalo/index.html#top";

    expect(normalizeSafeUrl("../jobs/42#apply", { baseUrl })).toBe(
      "https://careers.example.com/teams/jobs/42",
    );
    expect(
      normalizeSafeUrl("/jobs/42", {
        baseUrl,
        allowedHosts: ["example.com"],
        allowedHostRelation: "subdomain",
      }),
    ).toBe("https://careers.example.com/jobs/42");
    expect(
      normalizeSafeUrl("/jobs/42", { baseUrl: "http://example.com" }),
    ).toBe(null);
    expect(normalizeSafeUrl("/jobs/42")).toBeNull();
  });

  it("supports exact and subdomain source/ATS host policies", () => {
    expect(
      normalizeSafeUrl("https://careers.acme.example/jobs/1", {
        allowedHosts: ["careers.acme.example", "ats.example.net"],
        allowedHostRelation: "exact",
      }),
    ).toBe("https://careers.acme.example/jobs/1");
    expect(
      normalizeSafeUrl("https://jobs.acme.example/jobs/1", {
        allowedHosts: ["careers.acme.example", "ats.example.net"],
        allowedHostRelation: "exact",
      }),
    ).toBeNull();

    expect(
      normalizeSafeUrl("https://jobs.acme.example/jobs/1", {
        allowedHosts: ["acme.example"],
        allowedHostRelation: "subdomain",
      }),
    ).toBe("https://jobs.acme.example/jobs/1");
    expect(
      normalizeSafeUrl("https://acme.example.evil/jobs/1", {
        allowedHosts: ["acme.example"],
        allowedHostRelation: "subdomain",
      }),
    ).toBeNull();
    expect(
      normalizeSafeUrl("https://other.example/jobs/1", {
        allowedHosts: ["acme.example", "ats.example.net"],
        allowedHostRelation: "subdomain",
      }),
    ).toBeNull();
  });
});
