import crypto from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  verifyGitHubSignature,
  verifyHmacSignature,
} from "../webhookSignature";

function gh(body: string, secret: string): string {
  return (
    "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex")
  );
}

describe("verifyGitHubSignature", () => {
  const secret = "top-secret";
  const body = JSON.stringify({ hello: "world" });

  it("accepts a valid signature", () => {
    expect(verifyGitHubSignature(body, gh(body, secret), secret)).toBe(true);
  });

  it("rejects when header missing", () => {
    expect(verifyGitHubSignature(body, null, secret)).toBe(false);
  });

  it("rejects when secret missing", () => {
    expect(verifyGitHubSignature(body, gh(body, secret), "")).toBe(false);
  });

  it("rejects mismatched body", () => {
    expect(verifyGitHubSignature("{}", gh(body, secret), secret)).toBe(false);
  });

  it("rejects header without sha256= prefix", () => {
    const raw = crypto.createHmac("sha256", secret).update(body).digest("hex");
    expect(verifyGitHubSignature(body, raw, secret)).toBe(false);
  });

  it("rejects length-mismatched hex", () => {
    expect(verifyGitHubSignature(body, "sha256=deadbeef", secret)).toBe(false);
  });
});

describe("verifyHmacSignature base64 mode", () => {
  it("accepts a valid base64 signature without prefix", () => {
    const secret = "sq-secret";
    const body = "order-payload";
    const sig = crypto
      .createHmac("sha256", secret)
      .update(body)
      .digest("base64");
    expect(
      verifyHmacSignature({
        rawBody: body,
        header: sig,
        secret,
        encoding: "base64",
      }),
    ).toBe(true);
  });
});
