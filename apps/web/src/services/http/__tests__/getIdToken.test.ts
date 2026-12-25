import { describe, expect, it, vi } from "vitest";
import { createTokenReader } from "@/services/http/getIdToken";
describe("canonical client session token", () => {
  it("returns null when Firebase is unavailable rather than querying a default app", async () => {
    const read = createTokenReader(async () => null);
    expect(await read()).toBeNull();
  });
  it("waits for restored auth before reading the signed-in user and shares the client", async () => {
    const token = vi.fn(async () => "restored-token");
    let currentUser: { getIdToken: () => Promise<string> } | null = null;
    const auth = {
      get currentUser() {
        return currentUser;
      },
      authStateReady: vi.fn(async () => {
        currentUser = { getIdToken: token };
      }),
    };
    const load = vi.fn(async () => auth);
    const read = createTokenReader(load);
    expect(await read()).toBe("restored-token");
    expect(await read()).toBe("restored-token");
    expect(auth.authStateReady).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledOnce();
  });
  it("keeps a restored signed-out session signed out", async () => {
    const read = createTokenReader(async () => ({
      currentUser: null,
      authStateReady: async () => undefined,
    }));
    expect(await read()).toBeNull();
  });
});
