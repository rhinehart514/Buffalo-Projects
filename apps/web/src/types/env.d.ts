declare global {
  namespace NodeJS {
    interface ProcessEnv {
      /** The commit this build serves, inlined by next.config.mjs from .build-sha. */
      BUILD_SHA?: string;
      NEXT_PUBLIC_FIREBASE_API_KEY?: string;
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?: string;
      NEXT_PUBLIC_FIREBASE_PROJECT_ID?: string;
      NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?: string;
      NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?: string;
      NEXT_PUBLIC_FIREBASE_APP_ID?: string;
      NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID?: string;
      NEXT_PUBLIC_FIREBASE_EMULATOR?: string;
      NEXT_PUBLIC_ENABLE_ANALYTICS?: string;
      NEXT_PUBLIC_ANALYTICS_ID?: string;
      NEXT_PUBLIC_SITE_URL?: string;
      NEXT_PUBLIC_ENABLE_DEMOS?: string;
    }
  }
}

export {};
