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
    const { createSmtpTransport, smtpFromAddress } =
      await import("../emailTransport");
    const transporter = createSmtpTransport(process.env);
    const SMTP_FROM = smtpFromAddress(process.env);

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

  it("uses the supplied configuration rather than ambient credentials", async () => {
    vi.stubEnv("SMTP_USER", "ambient@example.test");
    const { createSmtpTransport, smtpFromAddress } =
      await import("../emailTransport");
    const env = {
      SMTP_HOST: "smtp.example.test",
      SMTP_PORT: "465",
      SMTP_USER: "injected@example.test",
      SMTP_PASS: "injected-password",
    };
    const transport = createSmtpTransport(env);
    expect(transport.options).toMatchObject({
      host: "smtp.example.test",
      port: 465,
      secure: true,
      auth: { user: "injected@example.test", pass: "injected-password" },
    });
    expect(smtpFromAddress(env)).toBe('"Buffalo" <injected@example.test>');
  });

  it("exposes the standard mail boundary for callers", async () => {
    vi.stubEnv("SMTP_USER", "local@example.test");
    vi.stubEnv("SMTP_PASS", "local-test-password");
    const { createSmtpTransport } = await import("../emailTransport");
    const transporter = createSmtpTransport(process.env);

    expect(transporter.sendMail).toBeDefined();
    expect(transporter.verify).toBeDefined();
  });
});
