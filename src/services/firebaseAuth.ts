import {
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  onAuthStateChanged,
  AuthError
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
import { logger } from '../utils/logger';

export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  createdAt?: string;
  lastLoginAt?: string;

  // Buffalo Projects specific fields
  firstName?: string;
  lastName?: string;
  bio?: string;
  buffaloConnection?: string;
  entrepreneurshipExperience?: 'student' | 'first_time' | 'serial' | 'educator';
  areasOfInterest?: string[];

  // Preferences
  theme?: 'dark' | 'light';
  notificationsEnabled?: boolean;
  onboardingCompleted?: boolean;

  // Subscription info
  subscriptionTier?: 'free' | 'student' | 'professional' | 'institutional';
  subscriptionStatus?: 'active' | 'past_due' | 'canceled' | 'trialing';
  trialEndsAt?: string;
}

export interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
}

class FirebaseAuthService {
  private static instance: FirebaseAuthService;
  private authStateCallbacks: ((user: User | null) => void)[] = [];

  private constructor() {
    // Initialize auth state listener
    onAuthStateChanged(auth, async (firebaseUser) => {
      const user = firebaseUser ? await this.createUserFromFirebase(firebaseUser) : null;
      this.authStateCallbacks.forEach(callback => callback(user));
    });
  }

  static getInstance(): FirebaseAuthService {
    if (!FirebaseAuthService.instance) {
      FirebaseAuthService.instance = new FirebaseAuthService();
    }
    return FirebaseAuthService.instance;
  }

  // Subscribe to auth state changes
  onAuthStateChange(callback: (user: User | null) => void): () => void {
    this.authStateCallbacks.push(callback);
    return () => {
      const index = this.authStateCallbacks.indexOf(callback);
      if (index > -1) {
        this.authStateCallbacks.splice(index, 1);
      }
    };
  }

  // Create user object from Firebase user + Firestore profile
  private async createUserFromFirebase(firebaseUser: FirebaseUser): Promise<User> {
    const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
    const userData = userDoc.data();

    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName,
      photoURL: firebaseUser.photoURL,
      emailVerified: firebaseUser.emailVerified,
      ...userData // Merge Firestore profile data
    };
  }

  // Register new user
  async register(
    email: string,
    password: string,
    profile: {
      firstName?: string;
      lastName?: string;
      buffaloConnection?: string;
      entrepreneurshipExperience?: 'student' | 'first_time' | 'serial' | 'educator';
    }
  ): Promise<User> {
    try {
      const { user: firebaseUser } = await createUserWithEmailAndPassword(auth, email, password);

      // Update display name
      const displayName = profile.firstName && profile.lastName
        ? `${profile.firstName} ${profile.lastName}`
        : profile.firstName || '';

      if (displayName) {
        await updateProfile(firebaseUser, { displayName });
      }

      // Create user profile in Firestore
      const userProfile: Partial<User> = {
        email: firebaseUser.email,
        displayName,
        firstName: profile.firstName,
        lastName: profile.lastName,
        buffaloConnection: profile.buffaloConnection,
        entrepreneurshipExperience: profile.entrepreneurshipExperience,

        // Defaults
        theme: 'dark',
        notificationsEnabled: true,
        onboardingCompleted: false,
        subscriptionTier: 'free',
        subscriptionStatus: 'active',
        areasOfInterest: [],

        // Timestamps
        createdAt: serverTimestamp() as any,
        lastLoginAt: serverTimestamp() as any
      };

      await setDoc(doc(db, 'users', firebaseUser.uid), userProfile, { merge: true });

      return await this.createUserFromFirebase(firebaseUser);
    } catch (error) {
      logger.error('Registration error:', error);
      throw this.handleAuthError(error as AuthError);
    }
  }

  // Sign in existing user
  async signIn(email: string, password: string): Promise<User> {
    try {
      const { user: firebaseUser } = await signInWithEmailAndPassword(auth, email, password);

      // Update last login time
      await setDoc(doc(db, 'users', firebaseUser.uid), {
        lastLoginAt: serverTimestamp()
      }, { merge: true });

      return await this.createUserFromFirebase(firebaseUser);
    } catch (error) {
      logger.error('Sign in error:', error);
      throw this.handleAuthError(error as AuthError);
    }
  }

  // Sign out
  async signOut(): Promise<void> {
    try {
      await signOut(auth);
    } catch (error) {
      logger.error('Sign out error:', error);
      throw this.handleAuthError(error as AuthError);
    }
  }

  // Send password reset email
  async resetPassword(email: string): Promise<void> {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error) {
      logger.error('Password reset error:', error);
      throw this.handleAuthError(error as AuthError);
    }
  }

  // Update user profile
  async updateUserProfile(updates: Partial<User>): Promise<User> {
    if (!auth.currentUser) {
      throw new Error('No authenticated user');
    }

    try {
      // Update Firebase Auth profile if display name changed
      if (updates.displayName !== undefined) {
        await updateProfile(auth.currentUser, { displayName: updates.displayName });
      }

      // Update Firestore profile
      await setDoc(doc(db, 'users', auth.currentUser.uid), {
        ...updates,
        updatedAt: serverTimestamp()
      }, { merge: true });

      return await this.createUserFromFirebase(auth.currentUser);
    } catch (error) {
      logger.error('Profile update error:', error);
      throw error;
    }
  }

  // Get current user
  getCurrentUser(): User | null {
    if (!auth.currentUser) {return null;}

    // This is synchronous and might not have Firestore data
    // For complete user data, use onAuthStateChange
    return {
      uid: auth.currentUser.uid,
      email: auth.currentUser.email,
      displayName: auth.currentUser.displayName,
      photoURL: auth.currentUser.photoURL,
      emailVerified: auth.currentUser.emailVerified
    };
  }

  // Check if user is authenticated
  isAuthenticated(): boolean {
    return !!auth.currentUser;
  }

  // Handle Firebase Auth errors
  private handleAuthError(error: AuthError): Error {
    switch (error.code) {
      case 'auth/user-not-found':
      case 'auth/wrong-password':
        return new Error('Invalid email or password');
      case 'auth/email-already-in-use':
        return new Error('Email address is already registered');
      case 'auth/weak-password':
        return new Error('Password must be at least 6 characters');
      case 'auth/invalid-email':
        return new Error('Invalid email address');
      case 'auth/too-many-requests':
        return new Error('Too many failed attempts. Please try again later');
      case 'auth/network-request-failed':
        return new Error('Network error. Please check your connection');
      default:
        return new Error(error.message || 'Authentication failed');
    }
  }

  // Utility method to wait for auth initialization
  async waitForAuthInit(): Promise<User | null> {
    return new Promise((resolve) => {
      const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        unsubscribe();
        const user = firebaseUser ? await this.createUserFromFirebase(firebaseUser) : null;
        resolve(user);
      });
    });
  }
}

// Export singleton instance
export const authService = FirebaseAuthService.getInstance();
export default authService;