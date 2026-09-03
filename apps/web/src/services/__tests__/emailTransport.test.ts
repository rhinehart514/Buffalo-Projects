import { describe, expect, it } from "vitest";

import { SMTP_FROM, transporter } from "../emailTransport";

describe("email transport", () => {
  it("builds the safe local default without opening a connection", () => {
    expect(transporter.options).toMatchObject({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: { user: "", pass: "" },
    });
    expect(SMTP_FROM).toBe('"Buffalo" <noreply@buffaloprojects.com>');
  });

  it("exposes the standard mail boundary for callers", () => {
    expect(transporter.sendMail).toBeDefined();
    expect(transporter.verify).toBeDefined();
  });
});
