import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  sendEmailVerification,
  reload,
  onAuthStateChanged,
} from "firebase/auth";
import type { User as FirebaseUser, AuthError } from "firebase/auth";

import { logger } from "../utils/logger";

import { auth, requireFirebaseAuth } from "./firebaseAuthClient";

import type { User } from "@/domain/authUser";

export type { User };

/**
 * Set or clear the buffalo-auth session cookie via server-side Set-Cookie header.
 * Cookie is httpOnly so it must be set/cleared via API route.
 */
async function setSessionCookie(active: boolean): Promise<void> {
  try {
    await fetch("/api/auth/session", {
      method: active ? "POST" : "DELETE",
    });
  } catch (_err) {
    // Cookie is httpOnly - client-side fallback not possible
    logger.warn("Failed to update session cookie via API");
  }
}

class FirebaseAuthService {
  private static instance: FirebaseAuthService;
  private authStateCallbacks: ((user: User | null) => void)[] = [];

  private constructor() {
    const authInstance = auth;

    if (!authInstance) {
      logger.warn(
        "Firebase Auth is not initialized; auth state listener disabled",
      );
      return;
    }

    onAuthStateChanged(authInstance, (firebaseUser) => {
      void this.handleAuthStateChange(firebaseUser);
    });
  }

  private handleAuthStateChange(firebaseUser: FirebaseUser | null): void {
    try {
      const user = firebaseUser
        ? this.createUserFromFirebase(firebaseUser)
        : null;
      this.authStateCallbacks.forEach((callback) => callback(user));
    } catch (error) {
      logger.error("Failed to process Firebase auth state", error);
    }
  }

  static getInstance(): FirebaseAuthService {
    if (!FirebaseAuthService.instance) {
      FirebaseAuthService.instance = new FirebaseAuthService();
    }
    return FirebaseAuthService.instance;
  }

  onAuthStateChange(callback: (user: User | null) => void): () => void {
    this.authStateCallbacks.push(callback);
    return () => {
      const index = this.authStateCallbacks.indexOf(callback);
      if (index > -1) {
        this.authStateCallbacks.splice(index, 1);
      }
    };
  }

  private createUserFromFirebase(firebaseUser: FirebaseUser): User {
    // Firebase Auth owns authentication identity. Product identity lives on
    // Builder and is loaded through /api/builder; do not merge the retired
    // users/{uid} profile copy back over provider-owned fields.
    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName,
      photoURL: firebaseUser.photoURL,
      emailVerified: firebaseUser.emailVerified,
    };
  }

  async register(
    email: string,
    password: string,
    profile: {
      firstName?: string;
      lastName?: string;
      buffaloConnection?: string;
      entrepreneurshipExperience?:
        | "student"
        | "first_time"
        | "serial"
        | "educator";
    },
  ): Promise<User> {
    try {
      const authInstance = requireFirebaseAuth();

      const { user: firebaseUser } = await createUserWithEmailAndPassword(
        authInstance,
        email,
        password,
      );

      const displayName =
        profile.firstName && profile.lastName
          ? `${profile.firstName} ${profile.lastName}`
          : profile.firstName || "";

      if (displayName) {
        await updateProfile(firebaseUser, { displayName });
      }

      const user = this.createUserFromFirebase(firebaseUser);
      await setSessionCookie(true).catch(() => undefined);

      return user;
    } catch (error) {
      logger.error("Registration error:", error);
      throw this.handleAuthError(error as AuthError);
    }
  }

  async signIn(email: string, password: string): Promise<User> {
    try {
      const authInstance = requireFirebaseAuth();

      const { user: firebaseUser } = await signInWithEmailAndPassword(
        authInstance,
        email,
        password,
      );

      // Return Auth identity immediately. Builder product identity is loaded by
      // authenticated product surfaces, not copied into users/{uid}.
      // Session cookie MUST be awaited because middleware needs it before /app loads.
      const basicUser: User = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName,
        photoURL: firebaseUser.photoURL,
        emailVerified: firebaseUser.emailVerified,
      };

      // Set httpOnly cookie via API (must await for cookie to be set before navigation)
      await setSessionCookie(true);
      return basicUser;
    } catch (error) {
      logger.error("Sign in error:", error);
      throw this.handleAuthError(error as AuthError);
    }
  }

  async signOut(): Promise<void> {
    try {
      const authInstance = requireFirebaseAuth();
      // Clear session cookie (server-side for reliability)
      await setSessionCookie(false);
      await signOut(authInstance);
    } catch (error) {
      logger.error("Sign out error:", error);
      throw this.handleAuthError(error as AuthError);
    }
  }

  async resetPassword(email: string): Promise<void> {
    try {
      const authInstance = requireFirebaseAuth();
      await sendPasswordResetEmail(authInstance, email);
    } catch (error) {
      logger.error("Password reset error:", error);
      throw this.handleAuthError(error as AuthError);
    }
  }

  getCurrentUser(): User | null {
    const authInstance = auth;
    if (!authInstance || !authInstance.currentUser) {
      return null;
    }

    // This is synchronous and might not have Firestore data
    // For complete user data, use onAuthStateChange
    return {
      uid: authInstance.currentUser.uid,
      email: authInstance.currentUser.email,
      displayName: authInstance.currentUser.displayName,
      photoURL: authInstance.currentUser.photoURL,
      emailVerified: authInstance.currentUser.emailVerified,
    };
  }

  async sendVerificationEmail(): Promise<void> {
    const user = requireFirebaseAuth().currentUser;
    if (!user) {
      throw new Error("Sign in again to verify your email.");
    }
    if (!user.emailVerified) {
      await sendEmailVerification(user);
    }
  }

  async refreshEmailVerification(): Promise<boolean> {
    const authInstance = requireFirebaseAuth();
    const user = authInstance.currentUser;
    if (!user) {
      throw new Error("Sign in again to verify your email.");
    }
    await reload(user);
    await user.getIdToken(true);
    if (authInstance.currentUser?.uid !== user.uid) {
      throw new Error("Your account changed. Sign in again to continue.");
    }
    this.handleAuthStateChange(user);
    return user.emailVerified;
  }

  isAuthenticated(): boolean {
    return !!auth && !!auth.currentUser;
  }

  private handleAuthError(error: AuthError): Error {
    switch (error.code) {
      case "auth/user-not-found":
      case "auth/wrong-password":
      case "auth/invalid-credential":
        return new Error("Invalid email or password");
      case "auth/email-already-in-use":
        return new Error(
          "This email already has an account. Try signing in instead.",
        );
      case "auth/weak-password":
        return new Error(
          "Password needs 8+ characters with an uppercase letter, a lowercase letter, and a number",
        );
      case "auth/invalid-email":
        return new Error("Invalid email address");
      case "auth/too-many-requests":
        return new Error("Too many failed attempts. Please try again later");
      case "auth/network-request-failed":
        return new Error("Network error. Please check your connection");
      case "auth/user-disabled":
        return new Error("This account has been disabled.");
      case "auth/operation-not-allowed":
        return new Error("This sign-in method is not enabled.");
      default:
        return new Error(error.message || "Authentication failed");
    }
  }

  /**
   * Resolve the current auth state once Firebase has restored persistence.
   *
   * Returns `{ user, timedOut }` rather than a bare `User | null` so callers
   * can tell two very different outcomes apart:
   *   - `timedOut: false, user: null` — Firebase authoritatively reports that
   *     nobody is signed in (no session, or refresh token gone). Callers must
   *     treat this as signed out and must NOT resurrect a persisted user.
   *   - `timedOut: true` — Firebase didn't answer within the budget (slow
   *     network). Callers may keep an optimistic persisted session.
   * Collapsing both into `null` is what created "zombie" sessions: a stale
   * localStorage user kept alive with no live token, so every authenticated
   * action (GitHub connect, settings) silently dead-ended.
   */
  async waitForAuthInit(): Promise<{ user: User | null; timedOut: boolean }> {
    const authInstance = auth;
    if (!authInstance) {
      logger.warn(
        "Firebase Auth not initialized; resolving waitForAuthInit with null",
      );
      return { user: null, timedOut: false };
    }

    return new Promise((resolve) => {
      let settled = false;
      let unsubscribe: () => void = () => undefined;
      const finish = (result: { user: User | null; timedOut: boolean }) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timeout);
        // The observer can fire synchronously in the emulator and in tests.
        // Deferring cleanup also handles that first callback safely.
        void Promise.resolve().then(() => unsubscribe());
        resolve(result);
      };

      // Enforce a 15s timeout to avoid indefinite loading states in UI.
      const timeout = setTimeout(() => {
        logger.warn("Auth init timeout after 15s");
        finish({ user: null, timedOut: true });
      }, 15000);
      unsubscribe = onAuthStateChanged(authInstance, (firebaseUser) => {
        try {
          const user = firebaseUser
            ? this.createUserFromFirebase(firebaseUser)
            : null;
          finish({ user, timedOut: false });
        } catch (error) {
          logger.error("Failed to initialize auth state", error);
          finish({ user: null, timedOut: false });
        }
      });
    });
  }
}

export const authService = FirebaseAuthService.getInstance();
