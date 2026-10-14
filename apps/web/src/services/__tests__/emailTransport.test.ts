import { afterEach, describe, expect, it, vi } from "vitest";

describe("email transport", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("builds the safe local default without opening a connection", async () => {
    vi.stubEnv("SMTP_HOST", "");
    vi.stubEnv("SMTP_PORT", "");
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASS", "");
    vi.stubEnv("SMTP_FROM", "");
    const { SMTP_FROM, transporter } = await import("../emailTransport");

    expect(transporter.options).toMatchObject({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: { user: "", pass: "" },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 10_000,
    });
    expect(SMTP_FROM).toBe('"Buffalo" <noreply@buffaloprojects.com>');
  });

  it("exposes the standard mail boundary for callers", async () => {
    vi.stubEnv("SMTP_USER", "local@example.test");
    vi.stubEnv("SMTP_PASS", "local-test-password");
    const { transporter } = await import("../emailTransport");

    expect(transporter.sendMail).toBeDefined();
    expect(transporter.verify).toBeDefined();
  });
});
