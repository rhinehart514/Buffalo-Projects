import { beforeEach, describe, expect, it, vi } from "vitest";

const firestore = vi.hoisted(() => {
  let docs = new Map<string, Record<string, unknown>>();

  return {
    setDocs(nextDocs: Record<string, Record<string, unknown>>) {
      docs = new Map(Object.entries(nextDocs));
    },
    collection: vi.fn(() => ({
      doc: vi.fn((uid: string) => ({
        get: vi.fn(async () => {
          const data = docs.get(uid);
          return {
            id: uid,
            exists: Boolean(data),
            data: () => data,
          };
        }),
      })),
    })),
    reset() {
      docs = new Map();
      this.collection.mockClear();
    },
  };
});

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: firestore.collection,
  },
}));

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { POST } from "../route";

function request(body: unknown) {
  return new Request("http://localhost/api/builders/batch", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

describe("POST /api/builders/batch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firestore.reset();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true } as any);
  });

  it("returns only public builder profiles for requested uids", async () => {
    firestore.setDocs({
      public: {
        name: "Public Builder",
        handle: "public-builder",
        avatarUrl: "https://example.com/public.png",
        oneLiner: "Building in public.",
        email: "hidden@example.com",
        privacy: "public",
      },
      link: {
        name: "Link Builder",
        handle: "link-builder",
        privacy: "link",
        shareToken: "secret",
      },
      private: {
        name: "Private Builder",
        handle: "private-builder",
        privacy: "private",
      },
      legacyPrivate: {
        name: "Legacy Private Builder",
        handle: "legacy-private",
        profilePublic: false,
      },
    });

    const res = await POST(
      request({ uids: ["public", "link", "private", "legacyPrivate"] }),
    );
    const data = (await res.json()) as {
      builders: Array<{ handle: string; email?: string }>;
    };

    expect(res.status).toBe(200);
    expect(data.builders).toEqual([
      {
        name: "Public Builder",
        handle: "public-builder",
        avatarUrl: "https://example.com/public.png",
        oneLiner: "Building in public.",
      },
    ]);
    expect(JSON.stringify(data)).not.toContain('"public"');
    expect(data.builders[0]).not.toHaveProperty("uid");
    expect(data.builders[0]?.email).toBeUndefined();
  });
});
