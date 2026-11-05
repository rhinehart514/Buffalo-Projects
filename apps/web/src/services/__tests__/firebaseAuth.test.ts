import { beforeEach, describe, expect, it, vi } from "vitest";

// ── Hoisted mocks ─────────────────────────────────────────────────
const mocks = vi.hoisted(() => {
  const mockFirebaseUser = {
    uid: "fb-uid-123",
    email: "test@example.com",
    displayName: "Test User",
    photoURL: null,
    emailVerified: true,
    getIdToken: vi.fn(),
  };

  return {
    mockFirebaseUser,
    createUserWithEmailAndPassword: vi.fn(),
    signInWithEmailAndPassword: vi.fn(),
    signOut: vi.fn(),
    updateProfile: vi.fn(),
    sendPasswordResetEmail: vi.fn(),
    sendEmailVerification: vi.fn(),
    reload: vi.fn(),
    onAuthStateChanged: vi.fn(),
    mockAuth: {
      currentUser: mockFirebaseUser,
    } as any,
  };
});

vi.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: mocks.createUserWithEmailAndPassword,
  signInWithEmailAndPassword: mocks.signInWithEmailAndPassword,
  signOut: mocks.signOut,
  updateProfile: mocks.updateProfile,
  sendPasswordResetEmail: mocks.sendPasswordResetEmail,
  sendEmailVerification: mocks.sendEmailVerification,
  reload: mocks.reload,
  onAuthStateChanged: mocks.onAuthStateChanged,
  getAuth: vi.fn(() => mocks.mockAuth),
}));

vi.mock("../firebase", () => ({
  auth: mocks.mockAuth,
  requireFirebaseAuth: () => mocks.mockAuth,
}));

vi.mock("../../utils/logger", () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

// Import AFTER mocks are set up
import { authService } from "../firebaseAuth";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 200 })),
  );
  mocks.mockAuth.currentUser = mocks.mockFirebaseUser;
  mocks.mockFirebaseUser.emailVerified = true;
  mocks.reload.mockReset();
});

describe("FirebaseAuthService", () => {
  it("sends verification only for a signed-in unverified identity", async () => {
    mocks.mockFirebaseUser.emailVerified = false;
    await authService.sendVerificationEmail();
    expect(mocks.sendEmailVerification).toHaveBeenCalledWith(
      mocks.mockFirebaseUser,
    );
    mocks.mockFirebaseUser.emailVerified = true;
    await authService.sendVerificationEmail();
    expect(mocks.sendEmailVerification).toHaveBeenCalledTimes(1);
    mocks.mockAuth.currentUser = null;
    await expect(authService.sendVerificationEmail()).rejects.toThrow(
      "Sign in again",
    );
  });

  it("refreshes verification and forces a fresh token before notifying subscribers", async () => {
    mocks.mockFirebaseUser.emailVerified = false;
    mocks.reload.mockImplementation(async () => {
      mocks.mockFirebaseUser.emailVerified = true;
    });
    const callback = vi.fn();
    const unsubscribe = authService.onAuthStateChange(callback);
    await expect(authService.refreshEmailVerification()).resolves.toBe(true);
    expect(mocks.reload).toHaveBeenCalledWith(mocks.mockFirebaseUser);
    expect(mocks.mockFirebaseUser.getIdToken).toHaveBeenCalledWith(true);
    expect(callback).toHaveBeenCalledWith(
      expect.objectContaining({ emailVerified: true }),
    );
    unsubscribe();
  });

  it("does not publish verification for an account that signed out during refresh", async () => {
    mocks.reload.mockImplementation(async () => {
      mocks.mockAuth.currentUser = null;
    });
    await expect(authService.refreshEmailVerification()).rejects.toThrow(
      "Your account changed",
    );
  });
  // ─── Register ───────────────────────────────────────────────────

  it("registers a new Auth user without creating a duplicate profile document", async () => {
    mocks.createUserWithEmailAndPassword.mockResolvedValue({
      user: mocks.mockFirebaseUser,
    });
    mocks.updateProfile.mockResolvedValue(undefined);

    const result = await authService.register(
      "test@example.com",
      "password123",
      {
        firstName: "Jane",
        lastName: "Doe",
        buffaloConnection: "student",
        entrepreneurshipExperience: "first_time",
      },
    );

    // Creates user with email/password
    expect(mocks.createUserWithEmailAndPassword).toHaveBeenCalledWith(
      mocks.mockAuth,
      "test@example.com",
      "password123",
    );

    // Updates display name
    expect(mocks.updateProfile).toHaveBeenCalledWith(mocks.mockFirebaseUser, {
      displayName: "Jane Doe",
    });

    // Returns user object
    expect(result.uid).toBe("fb-uid-123");
    expect(result.email).toBe("test@example.com");
  });

  it("handles register with only firstName", async () => {
    mocks.createUserWithEmailAndPassword.mockResolvedValue({
      user: mocks.mockFirebaseUser,
    });
    mocks.updateProfile.mockResolvedValue(undefined);

    await authService.register("test@example.com", "password123", {
      firstName: "Jane",
    });

    expect(mocks.updateProfile).toHaveBeenCalledWith(mocks.mockFirebaseUser, {
      displayName: "Jane",
    });
  });

  it("skips updateProfile when no name provided", async () => {
    mocks.createUserWithEmailAndPassword.mockResolvedValue({
      user: mocks.mockFirebaseUser,
    });

    await authService.register("test@example.com", "password123", {});

    expect(mocks.updateProfile).not.toHaveBeenCalled();
  });

  // ─── Sign In ────────────────────────────────────────────────────

  it("signs in without mutating a duplicate profile document", async () => {
    mocks.signInWithEmailAndPassword.mockResolvedValue({
      user: mocks.mockFirebaseUser,
    });

    const result = await authService.signIn("test@example.com", "password123");

    expect(mocks.signInWithEmailAndPassword).toHaveBeenCalledWith(
      mocks.mockAuth,
      "test@example.com",
      "password123",
    );

    expect(result.uid).toBe("fb-uid-123");
  });

  // ─── Sign Out ───────────────────────────────────────────────────

  it("signs out via Firebase Auth", async () => {
    mocks.signOut.mockResolvedValue(undefined);

    await authService.signOut();

    expect(mocks.signOut).toHaveBeenCalledWith(mocks.mockAuth);
  });

  // ─── Reset Password ─────────────────────────────────────────────

  it("sends password reset email", async () => {
    mocks.sendPasswordResetEmail.mockResolvedValue(undefined);

    await authService.resetPassword("test@example.com");

    expect(mocks.sendPasswordResetEmail).toHaveBeenCalledWith(
      mocks.mockAuth,
      "test@example.com",
    );
  });

  // ─── Error Mapping ──────────────────────────────────────────────

  it("maps auth/user-not-found to friendly error", async () => {
    mocks.signInWithEmailAndPassword.mockRejectedValue({
      code: "auth/user-not-found",
      message: "Firebase: Error",
    });

    await expect(authService.signIn("no@user.com", "pass")).rejects.toThrow(
      "Invalid email or password",
    );
  });

  it("maps auth/wrong-password to friendly error", async () => {
    mocks.signInWithEmailAndPassword.mockRejectedValue({
      code: "auth/wrong-password",
      message: "Firebase: Error",
    });

    await expect(
      authService.signIn("test@example.com", "wrong"),
    ).rejects.toThrow("Invalid email or password");
  });

  it("maps auth/email-already-in-use to friendly error", async () => {
    mocks.createUserWithEmailAndPassword.mockRejectedValue({
      code: "auth/email-already-in-use",
      message: "Firebase: Error",
    });

    await expect(
      authService.register("dup@example.com", "pass", {}),
    ).rejects.toThrow(
      "This email already has an account. Try signing in instead.",
    );
  });

  it("maps auth/weak-password to friendly error", async () => {
    mocks.createUserWithEmailAndPassword.mockRejectedValue({
      code: "auth/weak-password",
      message: "Firebase: Error",
    });

    await expect(
      authService.register("test@example.com", "12", {}),
    ).rejects.toThrow(
      "Password needs 8+ characters with an uppercase letter, a lowercase letter, and a number",
    );
  });

  it("maps auth/invalid-email to friendly error", async () => {
    mocks.signInWithEmailAndPassword.mockRejectedValue({
      code: "auth/invalid-email",
      message: "Firebase: Error",
    });

    await expect(authService.signIn("not-email", "pass")).rejects.toThrow(
      "Invalid email address",
    );
  });

  it("maps auth/too-many-requests to friendly error", async () => {
    mocks.signInWithEmailAndPassword.mockRejectedValue({
      code: "auth/too-many-requests",
      message: "Firebase: Error",
    });

    await expect(
      authService.signIn("test@example.com", "pass"),
    ).rejects.toThrow("Too many failed attempts");
  });

  it("maps auth/network-request-failed to friendly error", async () => {
    mocks.signInWithEmailAndPassword.mockRejectedValue({
      code: "auth/network-request-failed",
      message: "Firebase: Error",
    });

    await expect(
      authService.signIn("test@example.com", "pass"),
    ).rejects.toThrow("Network error");
  });

  it("maps auth/user-disabled to friendly error", async () => {
    mocks.signInWithEmailAndPassword.mockRejectedValue({
      code: "auth/user-disabled",
      message: "Firebase: Error",
    });

    await expect(
      authService.signIn("disabled@example.com", "pass"),
    ).rejects.toThrow("This account has been disabled");
  });

  it("maps auth/invalid-credential to friendly error", async () => {
    mocks.signInWithEmailAndPassword.mockRejectedValue({
      code: "auth/invalid-credential",
      message: "Firebase: Error",
    });

    await expect(authService.signIn("test@example.com", "bad")).rejects.toThrow(
      "Invalid email or password",
    );
  });

  it("falls back to error.message for unknown error codes", async () => {
    mocks.signInWithEmailAndPassword.mockRejectedValue({
      code: "auth/unknown-code",
      message: "Some unknown error",
    });

    await expect(
      authService.signIn("test@example.com", "pass"),
    ).rejects.toThrow("Some unknown error");
  });

  // ─── Auth State Change ──────────────────────────────────────────

  it("onAuthStateChange registers and returns unsubscribe function", () => {
    const callback = vi.fn();
    const unsub = authService.onAuthStateChange(callback);
    expect(typeof unsub).toBe("function");
  });

  // ─── getCurrentUser ─────────────────────────────────────────────

  it("returns current user synchronously", () => {
    const user = authService.getCurrentUser();
    expect(user).not.toBeNull();
    expect(user?.uid).toBe("fb-uid-123");
  });

  it("returns null when no current user", () => {
    mocks.mockAuth.currentUser = null;
    const user = authService.getCurrentUser();
    expect(user).toBeNull();
  });

  // ─── isAuthenticated ────────────────────────────────────────────

  it("returns true when user is signed in", () => {
    expect(authService.isAuthenticated()).toBe(true);
  });

  it("returns false when no user", () => {
    mocks.mockAuth.currentUser = null;
    expect(authService.isAuthenticated()).toBe(false);
  });

  // ─── waitForAuthInit ────────────────────────────────────────────

  it("resolves with user on auth init", async () => {
    const unsub = vi.fn();
    mocks.onAuthStateChanged.mockImplementation((_auth: any, callback: any) => {
      // Must return unsubscribe before calling callback (async)
      setTimeout(() => callback(mocks.mockFirebaseUser), 0);
      return unsub;
    });

    const result = await authService.waitForAuthInit();
    expect(result.user).not.toBeNull();
    expect(result.user?.uid).toBe("fb-uid-123");
    expect(result.timedOut).toBe(false);
    expect(unsub).toHaveBeenCalled();
  });

  it("resolves with null and timedOut=false when no user", async () => {
    const unsub = vi.fn();
    mocks.onAuthStateChanged.mockImplementation((_auth: any, callback: any) => {
      setTimeout(() => callback(null), 0);
      return unsub;
    });

    const result = await authService.waitForAuthInit();
    expect(result.user).toBeNull();
    expect(result.timedOut).toBe(false);
    expect(unsub).toHaveBeenCalled();
  });
});
