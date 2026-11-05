import { beforeEach, describe, expect, it, vi } from "vitest";

const { auth, limit, get, create, transaction, doc } = vi.hoisted(() => ({
  auth: vi.fn(),
  limit: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  transaction: vi.fn(),
  doc: vi.fn(),
}));
vi.mock("@/lib/http/networkAuth", () => ({ verifyNetworkSubject: auth }));
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: () => ({ doc }), runTransaction: transaction },
}));
import { createSpaceRegistrationHandler } from "./handler";
const POST = createSpaceRegistrationHandler(async () => ({ allowed: true }));
const data = {
  name: "Test Space",
  address: "100 Test Street, Buffalo",
  description: "A room for working together.",
};
const request = (body = data) =>
  new Request("http://localhost/api/spaces/register", {
    method: "POST",
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({
    uid: "operator-1",
    email: "operator@example.com",
    emailVerified: true,
  });
  doc.mockReturnValue({ id: "registration" });
  get.mockResolvedValue({ exists: false });
  transaction.mockImplementation(async (operation) =>
    operation({ get, create }),
  );
});
describe("Space beta registration", () => {
  it("rate limits before authentication and writes", async () => {
    limit.mockResolvedValueOnce({
      allowed: false,
      response: Response.json({ error: "Too many requests" }, { status: 429 }),
    });
    expect(
      (await createSpaceRegistrationHandler(limit)(request())).status,
    ).toBe(429);
    expect(auth).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });
  it("requires a verified email", async () => {
    auth.mockResolvedValue({
      uid: "operator-1",
      email: "operator@example.com",
      emailVerified: false,
    });
    expect((await POST(request())).status).toBe(403);
    expect(transaction).not.toHaveBeenCalled();
  });
  it("requires authentication before writing", async () => {
    auth.mockResolvedValue(null);
    expect((await POST(request())).status).toBe(401);
    expect(transaction).not.toHaveBeenCalled();
  });
  it("rejects invalid input", async () => {
    expect((await POST(request({ ...data, description: "" }))).status).toBe(
      400,
    );
    expect(transaction).not.toHaveBeenCalled();
  });
  it("saves a private registration with the verified owner", async () => {
    expect((await POST(request())).status).toBe(201);
    expect(create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        ...data,
        subjectId: "operator-1",
        contactEmail: "operator@example.com",
        status: "received",
      }),
    );
  });
  it("does not duplicate the same operator and space", async () => {
    await POST(request());
    const first = doc.mock.calls[0]?.[0];
    get.mockResolvedValue({ exists: true });
    create.mockClear();
    expect((await POST(request())).status).toBe(201);
    expect(doc.mock.calls[1]?.[0]).toBe(first);
    expect(create).not.toHaveBeenCalled();
  });
  it("reports storage failure instead of success", async () => {
    transaction.mockRejectedValue(new Error("offline"));
    expect((await POST(request())).status).toBe(503);
  });
  it("rejects owner injection", async () => {
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ ...data, subjectId: "someone-else" }),
      }),
    );
    expect(response.status).toBe(400);
  });
});
