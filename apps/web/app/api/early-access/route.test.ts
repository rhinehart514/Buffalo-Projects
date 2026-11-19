import { beforeEach, describe, expect, it, vi } from "vitest";

const { enforce, get, create, transaction, doc } = vi.hoisted(() => ({
  enforce: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  transaction: vi.fn(),
  doc: vi.fn(),
}));
vi.mock("@/lib/http/rateLimit", () => ({
  enforce,
  ipIdentifier: () => "ip:test",
}));
vi.mock("@/utils/env", () => ({
  getSiteUrl: () => "https://buffaloprojects.com",
}));
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: () => ({ doc }), runTransaction: transaction },
}));
import { POST } from "./route";

const details = {
  email: "TEST@example.com",
  organization: "Test school",
  interest: "Help students explore work",
  lightcast: "exploring",
  consent: true,
  website: "",
};
function request(
  body: unknown = details,
  origin = "https://buffaloprojects.com",
) {
  return new Request("https://buffaloprojects.com/api/early-access", {
    method: "POST",
    headers: { origin },
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  enforce.mockResolvedValue(null);
  get.mockResolvedValue({ exists: false });
  doc.mockReturnValue({ id: "test-request" });
  transaction.mockImplementation(async (operation) =>
    operation({ get, create }),
  );
});
describe("Early-access registration", () => {
  it("saves contact consent and normalized email without sending messages", async () => {
    expect((await POST(request())).status).toBe(201);
    expect(create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        email: "test@example.com",
        organization: "Test school",
        consent: true,
        source: "lightcast-early-access",
        status: "received",
      }),
    );
  });
  it("accepts a request from the form that no longer asks about Lightcast", async () => {
    const { lightcast: _lightcast, ...withoutLightcast } = details;
    expect((await POST(request(withoutLightcast))).status).toBe(201);
    expect(create).toHaveBeenCalledWith(
      expect.anything(),
      expect.not.objectContaining({ lightcast: expect.anything() }),
    );
  });
  it("rejects cross-origin requests before writing", async () => {
    expect(
      (await POST(request(details, "https://unrelated.example"))).status,
    ).toBe(403);
    expect(transaction).not.toHaveBeenCalled();
  });
  it.each([
    { ...details, consent: false },
    { ...details, email: "bad" },
    { ...details, organization: " " },
    { ...details, source: "injected" },
  ])("rejects invalid or unconsented data", async (body) => {
    expect((await POST(request(body))).status).toBe(400);
    expect(transaction).not.toHaveBeenCalled();
  });
  it("does not overwrite prior requests or disclose duplicates", async () => {
    const first = await POST(request());
    const key = doc.mock.calls[0]?.[0];
    get.mockResolvedValue({ exists: true });
    create.mockClear();
    const second = await POST(
      request({
        ...details,
        email: "test@example.com",
        organization: "Other school",
      }),
    );
    expect(await second.json()).toEqual(await first.json());
    expect(doc.mock.calls[1]?.[0]).toBe(key);
    expect(create).not.toHaveBeenCalled();
  });
  it("ignores the honeypot", async () => {
    expect((await POST(request({ ...details, website: "spam" }))).status).toBe(
      201,
    );
    expect(transaction).not.toHaveBeenCalled();
  });
  it("honors request limits", async () => {
    enforce.mockResolvedValue(new Response(null, { status: 429 }));
    expect((await POST(request())).status).toBe(429);
    expect(transaction).not.toHaveBeenCalled();
  });
  it("reports a failed write instead of confirming", async () => {
    transaction.mockRejectedValue(new Error("offline"));
    expect((await POST(request())).status).toBe(503);
  });
});
