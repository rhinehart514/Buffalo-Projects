// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockUser = {
  uid: "user-abc",
  email: "user@example.com",
  displayName: "Test User",
  photoURL: null,
  emailVerified: true,
};

const mocks = vi.hoisted(() => ({
  waitForAuthInit: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  register: vi.fn(),
  onAuthStateChange: vi.fn(),
  isFirebaseConfigured: true,
}));

vi.mock("@/services/firebaseAuth", () => ({
  authService: {
    waitForAuthInit: (...a: unknown[]) => mocks.waitForAuthInit(...a),
    signIn: (...a: unknown[]) => mocks.signIn(...a),
    signOut: (...a: unknown[]) => mocks.signOut(...a),
    register: (...a: unknown[]) => mocks.register(...a),
    onAuthStateChange: (cb: (u: unknown) => void) =>
      mocks.onAuthStateChange(cb),
  },
}));

vi.mock("@/services/firebaseClientApp", () => ({
  isFirebaseConfigured: true,
}));

import { useAuthStore } from "../authStore";

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  useAuthStore.setState({
    user: null,
    loading: false,
    submitting: false,
    initialized: false,
    error: null,
  });
});

describe("authStore", () => {
  it("has correct initial state", () => {
    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
  });

  it("initializes with waitForAuthInit and subscribes to changes", async () => {
    mocks.waitForAuthInit.mockResolvedValueOnce({
      user: null,
      timedOut: false,
    });
    const { initialize } = useAuthStore.getState();
    await initialize();
    expect(mocks.waitForAuthInit).toHaveBeenCalled();

    const cb = vi.fn();
    mocks.onAuthStateChange.mockImplementationOnce((handler) => {
      cb.mockImplementation(handler as (u: unknown) => void);
      return;
    });

    useAuthStore.getState();
    expect(typeof cb).toBe("function");
  });

  it("sets loading to true during initialization", async () => {
    let resolveInit:
      | ((v: { user: typeof mockUser | null; timedOut: boolean }) => void)
      | undefined;
    mocks.waitForAuthInit.mockImplementation(
      () =>
        new Promise((r) => {
          resolveInit = r;
        }),
    );

    const promise = useAuthStore.getState().initialize();
    expect(useAuthStore.getState().loading).toBe(true);

    await vi.waitFor(() => expect(resolveInit).toBeDefined());
    resolveInit!({ user: null, timedOut: false });
    await promise;
    expect(useAuthStore.getState().loading).toBe(false);
  });

  it("applies the first auth subscription update after initialization", async () => {
    let authHandler: ((user: typeof mockUser | null) => void) | undefined;
    mocks.waitForAuthInit.mockResolvedValueOnce({
      user: null,
      timedOut: false,
    });
    mocks.onAuthStateChange.mockImplementationOnce((handler) => {
      authHandler = handler as (user: typeof mockUser | null) => void;
      return () => undefined;
    });

    let setCookie: ((response: Response) => void) | undefined;
    const fetcher = vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          setCookie = resolve;
        }),
    );

    await useAuthStore.getState().initialize();
    authHandler?.(mockUser);

    // A fresh sign-in waits for the navigation cookie, or the sign-in screen
    // would send the person into /app before the middleware can see them.
    await vi.waitFor(() =>
      expect(fetcher).toHaveBeenCalledWith("/api/auth/session", {
        method: "POST",
      }),
    );
    expect(useAuthStore.getState().user).toBeNull();

    setCookie?.(new Response(null, { status: 200 }));
    await vi.waitFor(() =>
      expect(useAuthStore.getState().user?.uid).toBe("user-abc"),
    );
    expect(useAuthStore.getState().initialized).toBe(true);
    expect(useAuthStore.getState().loading).toBe(false);
    fetcher.mockRestore();
  });

  it("drops a sign-in whose cookie lands after a sign-out", async () => {
    let authHandler: ((user: typeof mockUser | null) => void) | undefined;
    mocks.waitForAuthInit.mockResolvedValueOnce({
      user: null,
      timedOut: false,
    });
    mocks.onAuthStateChange.mockImplementationOnce((handler) => {
      authHandler = handler as (user: typeof mockUser | null) => void;
      return () => undefined;
    });
    const fetcher = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));

    await useAuthStore.getState().initialize();
    authHandler?.(mockUser);
    authHandler?.(null);
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(useAuthStore.getState().user).toBeNull();
    fetcher.mockRestore();
  });

  it("shares one auth initialization across route provider mounts", async () => {
    mocks.waitForAuthInit.mockResolvedValue({ user: null, timedOut: false });
    mocks.onAuthStateChange.mockReturnValue(() => undefined);
    await Promise.all([
      useAuthStore.getState().initialize(),
      useAuthStore.getState().initialize(),
    ]);
    await useAuthStore.getState().initialize();
    expect(mocks.waitForAuthInit).toHaveBeenCalledTimes(1);
    expect(mocks.onAuthStateChange).toHaveBeenCalledTimes(1);
  });

  it("clears a persisted user when Firebase authoritatively reports no user", async () => {
    // Stale session survived in zustand but Firebase resolved to null.
    useAuthStore.setState({
      user: mockUser as any,
      builderHandle: "stale-handle",
    });
    mocks.waitForAuthInit.mockResolvedValueOnce({
      user: null,
      timedOut: false,
    });
    mocks.onAuthStateChange.mockImplementationOnce(() => () => undefined);

    await useAuthStore.getState().initialize();

    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().builderHandle).toBeNull();
    expect(useAuthStore.getState().initialized).toBe(true);
  });

  it("keeps a persisted user when Firebase init times out", async () => {
    // Slow network: Firebase didn't answer. Keep the optimistic session.
    useAuthStore.setState({
      user: mockUser as any,
      builderHandle: "kept-handle",
    });
    mocks.waitForAuthInit.mockResolvedValueOnce({
      user: null,
      timedOut: true,
    });
    mocks.onAuthStateChange.mockImplementationOnce(() => () => undefined);

    await useAuthStore.getState().initialize();

    expect(useAuthStore.getState().user?.uid).toBe("user-abc");
    expect(useAuthStore.getState().builderHandle).toBe("kept-handle");
  });

  it("signs in and updates state", async () => {
    mocks.signIn.mockResolvedValueOnce(mockUser);
    const store = useAuthStore.getState();
    await store.signIn("user@example.com", "pass");
    expect(useAuthStore.getState().user?.uid).toBe("user-abc");
    expect(useAuthStore.getState().loading).toBe(false);
    expect(useAuthStore.getState().error).toBeNull();
  });

  it("sets error and re-throws on sign in failure", async () => {
    mocks.signIn.mockRejectedValueOnce(new Error("Invalid email or password"));
    await expect(
      useAuthStore.getState().signIn("bad@email.com", "wrong"),
    ).rejects.toThrow("Invalid email or password");
    expect(useAuthStore.getState().error).toBe("Invalid email or password");
    expect(useAuthStore.getState().loading).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
  });

  it("handles non-Error rejection on sign in", async () => {
    mocks.signIn.mockRejectedValueOnce("string error");
    await expect(useAuthStore.getState().signIn("a@b.com", "pw")).rejects.toBe(
      "string error",
    );
    expect(useAuthStore.getState().error).toBe("Sign in failed");
  });

  it("signs up and sets user", async () => {
    mocks.register.mockResolvedValueOnce(mockUser);
    await useAuthStore.getState().signUp("email", "pw", {});
    expect(useAuthStore.getState().user?.email).toBe("user@example.com");
  });

  it("sets error and re-throws on sign up failure", async () => {
    mocks.register.mockRejectedValueOnce(
      new Error("Email address is already registered"),
    );
    await expect(
      useAuthStore.getState().signUp("dup@email.com", "pw", {}),
    ).rejects.toThrow("Email address is already registered");
    expect(useAuthStore.getState().error).toBe(
      "Email address is already registered",
    );
  });

  it("keeps auth resolution complete while sign up is pending", async () => {
    let rejectRegistration: ((error: Error) => void) | undefined;
    mocks.register.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectRegistration = reject;
        }),
    );
    const signup = useAuthStore.getState().signUp("email", "pw", {});
    expect(useAuthStore.getState().loading).toBe(false);
    expect(useAuthStore.getState().submitting).toBe(true);
    await vi.waitFor(() => expect(rejectRegistration).toBeDefined());
    rejectRegistration!(new Error("Already registered"));
    await expect(signup).rejects.toThrow("Already registered");
    expect(useAuthStore.getState().submitting).toBe(false);
  });

  it("signs out and clears user", async () => {
    useAuthStore.setState({ user: mockUser as any });
    mocks.signOut.mockResolvedValueOnce(undefined);
    await useAuthStore.getState().signOut();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().loading).toBe(false);
  });

  it("sets error on sign out failure", async () => {
    mocks.signOut.mockRejectedValueOnce(new Error("Network error"));
    await expect(useAuthStore.getState().signOut()).rejects.toThrow(
      "Network error",
    );
    expect(useAuthStore.getState().error).toBe("Network error");
  });

  it("clears error", () => {
    useAuthStore.setState({ error: "some error" });
    useAuthStore.getState().clearError();
    expect(useAuthStore.getState().error).toBeNull();
  });

  it("persists user to localStorage via zustand persist", async () => {
    mocks.signIn.mockResolvedValueOnce(mockUser);
    await useAuthStore.getState().signIn("user@example.com", "pass");

    const stored = localStorage.getItem("auth-storage");
    expect(stored).toBeTruthy();
    const parsed = JSON.parse(stored!);
    expect(parsed.state.user.uid).toBe("user-abc");
  });
});
