import { describe, expect, it } from "vitest";

import { checkCredential } from "./credential";

const restricted = "rk_live_a1b2c3d4e5f6g7h8i9j0";

describe("a pasted Stripe key", () => {
  it("accepts a restricted key, live or test, and keeps only its ending as a hint", () => {
    expect(checkCredential("stripe", `  ${restricted}  `)).toEqual({
      ok: true,
      secret: restricted,
      hint: "live key …i9j0",
    });
    expect(
      checkCredential("stripe", "rk_test_a1b2c3d4e5f6g7h8i9j0"),
    ).toMatchObject({ ok: true, hint: "test key …i9j0" });
  });

  it("refuses a secret key and says why, without repeating it", () => {
    const secret = "sk_live_a1b2c3d4e5f6g7h8i9j0k1l2";
    const result = checkCredential("stripe", secret);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.why).toContain("secret key");
      expect(result.why).toContain("move money");
      expect(result.why).toContain("rk_");
      expect(result.why).not.toContain(secret);
    }
    expect(checkCredential("stripe", "sk_test_a1b2c3d4e5f6g7h8i9j0").ok).toBe(
      false,
    );
  });

  it("refuses a publishable key and anything that is not a key", () => {
    expect(checkCredential("stripe", "pk_live_a1b2c3d4e5f6g7h8i9j0").ok).toBe(
      false,
    );
    expect(checkCredential("stripe", "hello").ok).toBe(false);
    expect(checkCredential("stripe", "rk_live_short").ok).toBe(false);
    expect(checkCredential("stripe", "   ")).toEqual({
      ok: false,
      why: "Paste the key first.",
    });
  });
});

describe("a pasted Vercel token", () => {
  it("accepts a token and refuses what has spaces or is too short", () => {
    expect(checkCredential("vercel", "A1b2C3d4E5f6G7h8I9j0K1l2")).toMatchObject(
      { ok: true, hint: "token …K1l2" },
    );
    expect(checkCredential("vercel", "two words here but long enough").ok).toBe(
      false,
    );
    expect(checkCredential("vercel", "short").ok).toBe(false);
  });
});
