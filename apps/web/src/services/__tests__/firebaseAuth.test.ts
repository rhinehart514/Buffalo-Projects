import { beforeEach, describe, expect, it, vi } from "vitest";

// ── Hoisted mocks ─────────────────────────────────────────────────
const mocks = vi.hoisted(() => {
  const mockFirebaseUser = {
    uid: "fb-uid-123",
    email: "test@example.com",
    displayName: "Test User",
    photoURL: null,
    emailVerified: true,
  };

  return {
    mockFirebaseUser,
    createUserWithEmailAndPassword: vi.fn(),
    signInWithEmailAndPassword: vi.fn(),
    signOut: vi.fn(),
    updateProfile: vi.fn(),
    sendPasswordResetEmail: vi.fn(),
    onAuthStateChanged: vi.fn(),
    doc: vi.fn(),
    setDoc: vi.fn(),
    getDoc: vi.fn(),
    serverTimestamp: vi.fn(() => "mock-timestamp"),
    mockAuth: {
      currentUser: mockFirebaseUser,
    } as any,
    mockDb: { type: "firestore" } as any,
  };
});

vi.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: mocks.createUserWithEmailAndPassword,
  signInWithEmailAndPassword: mocks.signInWithEmailAndPassword,
  signOut: mocks.signOut,
  updateProfile: mocks.updateProfile,
  sendPasswordResetEmail: mocks.sendPasswordResetEmail,
  onAuthStateChanged: mocks.onAuthStateChanged,
  getAuth: vi.fn(() => mocks.mockAuth),
}));

vi.mock("firebase/firestore", () => ({
  doc: mocks.doc,
  setDoc: mocks.setDoc,
  getDoc: mocks.getDoc,
  serverTimestamp: mocks.serverTimestamp,
  getFirestore: vi.fn(() => mocks.mockDb),
}));

vi.mock("../firebase", () => ({
  auth: mocks.mockAuth,
  db: mocks.mockDb,
  requireFirebaseAuth: () => mocks.mockAuth,
  requireFirestore: () => mocks.mockDb,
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
  mocks.mockAuth.currentUser = mocks.mockFirebaseUser;

  // Default: getDoc returns basic profile data
  mocks.getDoc.mockResolvedValue({
    data: () => ({
      displayName: "Test User",
      email: "test@example.com",
    }),
  });

  // Default: setDoc succeeds
  mocks.setDoc.mockResolvedValue(undefined);
});

describe("FirebaseAuthService", () => {
  // ─── Register ───────────────────────────────────────────────────

  it("registers a new user, sets profile, and creates Firestore doc", async () => {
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

    // Writes user profile to Firestore
    expect(mocks.setDoc).toHaveBeenCalled();
    const setDocCall = mocks.setDoc.mock.calls[0];
    expect(setDocCall[1]).toMatchObject({
      email: "test@example.com",
      displayName: "Jane Doe",
      firstName: "Jane",
      lastName: "Doe",
      buffaloConnection: "student",
      entrepreneurshipExperience: "first_time",
      theme: "dark",
      notificationsEnabled: true,
      isMentor: false,
    });
    expect(setDocCall[2]).toEqual({ merge: true });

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

  it("signs in and updates lastLoginAt", async () => {
    mocks.signInWithEmailAndPassword.mockResolvedValue({
      user: mocks.mockFirebaseUser,
    });

    const result = await authService.signIn("test@example.com", "password123");

    expect(mocks.signInWithEmailAndPassword).toHaveBeenCalledWith(
      mocks.mockAuth,
      "test@example.com",
      "password123",
    );

    // Updates lastLoginAt in Firestore
    expect(mocks.setDoc).toHaveBeenCalled();
    const setDocCall = mocks.setDoc.mock.calls[0];
    expect(setDocCall[1]).toMatchObject({ lastLoginAt: "mock-timestamp" });
    expect(setDocCall[2]).toEqual({ merge: true });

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

  // ─── Update Profile ─────────────────────────────────────────────

  it("updates user profile in Firebase Auth and Firestore", async () => {
    mocks.updateProfile.mockResolvedValue(undefined);

    const result = await authService.updateUserProfile({
      displayName: "New Name",
    });

    // Updates Firebase Auth profile
    expect(mocks.updateProfile).toHaveBeenCalledWith(mocks.mockFirebaseUser, {
      displayName: "New Name",
    });

    // Updates Firestore
    expect(mocks.setDoc).toHaveBeenCalled();
    const call = mocks.setDoc.mock.calls[0];
    expect(call[1]).toMatchObject({
      displayName: "New Name",
      updatedAt: "mock-timestamp",
    });

    expect(result.uid).toBe("fb-uid-123");
  });

  it("throws when no authenticated user for updateProfile", async () => {
    mocks.mockAuth.currentUser = null;

    await expect(
      authService.updateUserProfile({ displayName: "X" }),
    ).rejects.toThrow("No authenticated user");
  });

  it("skips Firebase Auth update when displayName not in updates", async () => {
    await authService.updateUserProfile({ bio: "New bio" } as any);

    expect(mocks.updateProfile).not.toHaveBeenCalled();
    // But still writes to Firestore
    expect(mocks.setDoc).toHaveBeenCalled();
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
    ).rejects.toThrow("Password must be at least 6 characters");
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
