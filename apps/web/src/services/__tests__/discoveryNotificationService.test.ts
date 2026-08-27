// oxlint-disable anti-slop/no-module-mocking -- isolate email delivery and builder lookup boundaries.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetBuilder, mockSendMail, mockInfo } = vi.hoisted(() => ({
  mockGetBuilder: vi.fn(),
  mockSendMail: vi.fn(async () => ({ messageId: "mail-1" })),
  mockInfo: vi.fn(),
}));

vi.mock("@/services/domainService", () => ({
  getBuilder: mockGetBuilder,
}));

vi.mock("@/services/emailTransport", () => ({
  SMTP_FROM: "Buffalo Projects <hello@example.com>",
  transporter: {
    sendMail: mockSendMail,
  },
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    info: mockInfo,
  },
}));

import { sendDiscoveryContactRequestEmail } from "../discoveryNotificationService";

describe("discoveryNotificationService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetBuilder.mockResolvedValue({ email: "builder@example.com" });
    mockSendMail.mockResolvedValue({ messageId: "mail-1" });
    vi.stubEnv("SMTP_USER", "smtp-user");
    vi.stubEnv("SMTP_PASS", "smtp-pass");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://buffalo.example");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("suppresses contact email when SMTP credentials are absent", async () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASS", "");

    await expect(
      sendDiscoveryContactRequestEmail({
        builderId: "builder-1",
        orgName: "Acme",
        orgType: "accelerator",
        message: "We would like to meet.",
      }),
    ).resolves.toBeUndefined();
    expect(mockGetBuilder).not.toHaveBeenCalled();
    expect(mockSendMail).not.toHaveBeenCalled();
    expect(mockInfo).toHaveBeenCalledWith(
      "SMTP not configured; skipping discovery contact email",
    );
  });

  it("does not send when the builder has no reachable email address", async () => {
    mockGetBuilder.mockResolvedValueOnce({ uid: "builder-1", email: null });

    await sendDiscoveryContactRequestEmail({
      builderId: "builder-1",
      orgName: "Acme",
      orgType: "accelerator",
      message: "We would like to meet.",
    });

    expect(mockGetBuilder).toHaveBeenCalledWith("builder-1");
    expect(mockSendMail).not.toHaveBeenCalled();
  });

  it("escapes organization and message content before sending the request", async () => {
    await sendDiscoveryContactRequestEmail({
      builderId: "builder-1",
      orgName: "Acme & <Partners>",
      orgType: 'Org "type"',
      message: "Hello <script>alert('x')</script> & welcome.",
    });

    expect(mockSendMail).toHaveBeenCalledWith({
      from: "Buffalo Projects <hello@example.com>",
      to: "builder@example.com",
      subject: "Acme & <Partners> requested to contact you on Buffalo",
      html: expect.stringContaining(
        "Acme &amp; &lt;Partners&gt; (Org &quot;type&quot;) found your work",
      ),
    });
    const html = mockSendMail.mock.calls[0]?.[0]?.html;
    expect(html).toContain(
      "Hello &lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt; &amp; welcome.",
    );
    expect(html).toContain("https://buffalo.example/app/settings#discovery");
  });

  it("uses the safe default app URL when configuration is absent", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("SMTP_USER", "smtp-user");
    vi.stubEnv("SMTP_PASS", "smtp-pass");

    await sendDiscoveryContactRequestEmail({
      builderId: "builder-1",
      orgName: "Acme",
      orgType: "accelerator",
      message: "A note.",
    });

    expect(mockSendMail.mock.calls[0]?.[0]?.html).toContain(
      "https://buffaloprojects.com/app/settings#discovery",
    );
  });
});
