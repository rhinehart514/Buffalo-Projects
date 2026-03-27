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

import type { User } from "@/types";

export interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
}

export type { User };

/**
 * Set or clear the buffalo-auth session cookie via server-side Set-Cookie header.
 * This is more reliable than document.cookie for Next.js Edge Middleware on Vercel.
 */
async function setSessionCookie(active: boolean): Promise<void> {
  try {
    await fetch("/api/auth/session", {
      method: active ? "POST" : "DELETE",
    });
  } catch (_err) {
    // Fallback to client-side cookie if API route fails
    if (active) {
      document.cookie = `buffalo-auth=1; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax; Secure`;
    } else {
      document.cookie = "buffalo-auth=; path=/; max-age=0";
    }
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

      const userProfile = {
        email: firebaseUser.email,
        displayName,
        firstName: profile.firstName,
        lastName: profile.lastName,
        buffaloConnection: profile.buffaloConnection,
        entrepreneurshipExperience: profile.entrepreneurshipExperience,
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
      // Session cookie MUST be awaited — middleware needs it before /dashboard loads.
      const basicUser: User = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName,
        photoURL: firebaseUser.photoURL,
        emailVerified: firebaseUser.emailVerified,
      };

      // Set cookie synchronously (instant, available for next navigation)
      // then fire server-side cookie in background for reliability
      if (typeof document !== "undefined") {
        document.cookie = `buffalo-auth=1; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax; Secure`;
      }
      void setSessionCookie(true);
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

  async waitForAuthInit(): Promise<User | null> {
    const authInstance = auth;
    if (!authInstance) {
      logger.warn(
        "Firebase Auth not initialized; resolving waitForAuthInit with null",
      );
      return null;
    }

    const initPromise = new Promise<User | null>((resolve) => {
      const unsubscribe = onAuthStateChanged(authInstance, (firebaseUser) => {
        unsubscribe();
        void (async () => {
          try {
            const user = firebaseUser
              ? await this.createUserFromFirebase(firebaseUser)
              : null;
            resolve(user);
          } catch (error) {
            logger.error("Failed to initialize auth state", error);
            resolve(null);
          }
        })();
      });
    });

    // Enforce a 15s timeout to avoid indefinite loading states in UI.
    // 5s was too aggressive — mobile and slow networks regularly exceed it,
    // causing false sign-outs and redirect loops.
    const timeoutPromise = new Promise<User | null>((resolve) => {
      setTimeout(() => {
        logger.warn("Auth init timeout after 15s");
        resolve(null);
      }, 15000);
    });

    return await Promise.race([initPromise, timeoutPromise]);
  }
}

export const authService = FirebaseAuthService.getInstance();
