import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  onAuthStateChanged,
} from "firebase/auth";
import type { User as FirebaseUser, AuthError } from "firebase/auth";
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";

import { logger } from "../utils/logger";

import { auth, db, requireFirebaseAuth, requireFirestore } from "./firebase";

import type { User } from "@/types/domain";

export interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
}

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

  private async handleAuthStateChange(
    firebaseUser: FirebaseUser | null,
  ): Promise<void> {
    try {
      const user = firebaseUser
        ? await this.createUserFromFirebase(firebaseUser)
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

  private async createUserFromFirebase(
    firebaseUser: FirebaseUser,
  ): Promise<User> {
    let profileData: Partial<User> = {};

    const firestore = db;
    if (firestore) {
      try {
        const userDoc = await getDoc(doc(firestore, "users", firebaseUser.uid));
        profileData = (userDoc.data() as Partial<User>) ?? {};
      } catch (error) {
        logger.warn("Failed to load user profile from Firestore:", error);
      }
    } else {
      logger.debug(
        "Firestore not initialized; returning basic Firebase user data",
      );
    }

    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName,
      photoURL: firebaseUser.photoURL,
      emailVerified: firebaseUser.emailVerified,
      ...profileData, // Merge Firestore profile data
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
      const firestore = requireFirestore();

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

      // Firestore rejects undefined field values, and join-flow signups
      // provide no profile fields — only include the ones that exist.
      const userProfile = {
        email: firebaseUser.email,
        displayName,
        ...(profile.firstName !== undefined && {
          firstName: profile.firstName,
        }),
        ...(profile.lastName !== undefined && { lastName: profile.lastName }),
        ...(profile.buffaloConnection !== undefined && {
          buffaloConnection: profile.buffaloConnection,
        }),
        ...(profile.entrepreneurshipExperience !== undefined && {
          entrepreneurshipExperience: profile.entrepreneurshipExperience,
        }),
        theme: "dark",
        notificationsEnabled: true,
        isMentor: false,
        emailNotifications: true,
        onboardingCompleted: false,
        subscriptionTier: "free",
        subscriptionStatus: "active",
        areasOfInterest: [],
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      } satisfies Record<string, unknown>;

      // Write profile first (createUserFromFirebase reads it), but don't
      // block on session cookie — that's fire-and-forget
      await setDoc(doc(firestore, "users", firebaseUser.uid), userProfile, {
        merge: true,
      });

      const [user] = await Promise.all([
        this.createUserFromFirebase(firebaseUser),
        setSessionCookie(true).catch(() => undefined),
      ]);

      return user;
    } catch (error) {
      logger.error("Registration error:", error);
      throw this.handleAuthError(error as AuthError);
    }
  }

  async signIn(email: string, password: string): Promise<User> {
    try {
      const authInstance = requireFirebaseAuth();
      const firestore = requireFirestore();

      const { user: firebaseUser } = await signInWithEmailAndPassword(
        authInstance,
        email,
        password,
      );

      // Return basic user immediately — don't block on Firestore profile read
      // or lastLoginAt. The full profile will be picked up by onAuthStateChanged.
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
      void setDoc(
        doc(firestore, "users", firebaseUser.uid),
        { lastLoginAt: serverTimestamp() } satisfies Record<string, unknown>,
        { merge: true },
      ).catch(() => undefined);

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

  async updateUserProfile(updates: Partial<User>): Promise<User> {
    const authInstance = requireFirebaseAuth();
    const firestore = requireFirestore();
    const currentUser = authInstance.currentUser;

    if (!currentUser) {
      throw new Error("No authenticated user");
    }

    try {
      if (updates.displayName !== undefined) {
        await updateProfile(currentUser, { displayName: updates.displayName });
      }

      await setDoc(
        doc(firestore, "users", currentUser.uid),
        {
          ...updates,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      return await this.createUserFromFirebase(currentUser);
    } catch (error) {
      logger.error("Profile update error:", error);
      throw error;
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
        return new Error("Password must be at least 6 characters");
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

    const initPromise = new Promise<{ user: User | null; timedOut: boolean }>(
      (resolve) => {
        const unsubscribe = onAuthStateChanged(authInstance, (firebaseUser) => {
          unsubscribe();
          void (async () => {
            try {
              const user = firebaseUser
                ? await this.createUserFromFirebase(firebaseUser)
                : null;
              resolve({ user, timedOut: false });
            } catch (error) {
              logger.error("Failed to initialize auth state", error);
              resolve({ user: null, timedOut: false });
            }
          })();
        });
      },
    );

    // Enforce a 15s timeout to avoid indefinite loading states in UI.
    // 5s was too aggressive — mobile and slow networks regularly exceed it,
    // causing false sign-outs and redirect loops.
    const timeoutPromise = new Promise<{
      user: User | null;
      timedOut: boolean;
    }>((resolve) => {
      setTimeout(() => {
        logger.warn("Auth init timeout after 15s");
        resolve({ user: null, timedOut: true });
      }, 15000);
    });

    return await Promise.race([initPromise, timeoutPromise]);
  }
}

export const authService = FirebaseAuthService.getInstance();
