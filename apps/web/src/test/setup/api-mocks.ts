/**
 * Firebase Admin Mock Setup for API Route Tests
 *
 * API routes use firebase-admin (server-side), not the client SDK.
 * This file provides mock implementations for testing route handlers.
 */

import { vi } from "vitest";

// ============================================================================
// Mock Firestore Admin
// ============================================================================

export interface MockDocSnapshot {
  id: string;
  exists: boolean;
  data: () => Record<string, unknown> | undefined;
}

export interface MockQuerySnapshot {
  docs: MockDocSnapshot[];
  empty: boolean;
  size: number;
}

// Chainable query builder
export function createMockQuery(docs: MockDocSnapshot[] = []): any {
  const snapshot: MockQuerySnapshot = {
    docs,
    empty: docs.length === 0,
    size: docs.length,
  };

  const chain: any = {
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    get: vi.fn().mockResolvedValue(snapshot),
  };

  // Make chain methods return the chain
  chain.where.mockReturnValue(chain);
  chain.orderBy.mockReturnValue(chain);
  chain.limit.mockReturnValue(chain);

  return chain;
}

export function createMockDocRef(
  id: string,
  data?: Record<string, unknown>,
): any {
  const exists = data !== undefined;
  const snapshot: MockDocSnapshot = {
    id,
    exists,
    data: () => (exists ? data : undefined),
  };

  return {
    id,
    get: vi.fn().mockResolvedValue(snapshot),
    set: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
  };
}

export function createMockCollection(docs: MockDocSnapshot[] = []): any {
  const query = createMockQuery(docs);

  return {
    ...query,
    doc: vi.fn((id: string) => {
      const found = docs.find((d) => d.id === id);
      return createMockDocRef(id, found?.exists ? found.data() : undefined);
    }),
    add: vi.fn().mockResolvedValue({ id: "new-doc-id" }),
  };
}

export function createMockAdminDb(
  collections: Record<string, MockDocSnapshot[]> = {},
): any {
  return {
    collection: vi.fn((name: string) => {
      return createMockCollection(collections[name] ?? []);
    }),
    runTransaction: vi.fn(async (fn: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn(async (ref: any) => ref.get()),
        set: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      };
      return fn(tx);
    }),
  };
}

// ============================================================================
// Mock Auth Admin
// ============================================================================

export function createMockAdminAuth(): any {
  return {
    verifyIdToken: vi.fn().mockResolvedValue({
      uid: "test-user-id",
      email: "test@example.com",
      email_verified: true,
    }),
    createUser: vi.fn().mockResolvedValue({ uid: "new-user-id" }),
    createCustomToken: vi.fn().mockResolvedValue("mock-custom-token"),
  };
}

// ============================================================================
// Request/Response Helpers
// ============================================================================

export function createMockRequest(
  method: string,
  url: string,
  options: {
    body?: unknown;
    headers?: Record<string, string>;
    authenticated?: boolean;
  } = {},
): Request {
  const headers = new Headers(options.headers ?? {});

  if (options.authenticated !== false) {
    headers.set("Authorization", "Bearer mock-valid-token");
  }

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  return new Request(url, {
    method,
    headers,
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
}

export async function parseJsonResponse(response: Response) {
  return {
    status: response.status,
    data: (await response.json()) as Record<string, unknown>,
  };
}

// ============================================================================
// FieldValue Mock
// ============================================================================

export const mockFieldValue = {
  serverTimestamp: vi.fn(() => ({ _type: "serverTimestamp" })),
  increment: vi.fn((n: number) => ({ _type: "increment", value: n })),
  arrayUnion: vi.fn((...args: unknown[]) => ({
    _type: "arrayUnion",
    values: args,
  })),
  arrayRemove: vi.fn((...args: unknown[]) => ({
    _type: "arrayRemove",
    values: args,
  })),
};
