// Firebase configuration and initialization
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import { getAnalytics, isSupported } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCr5JXEY6fNa5KT-3Aeg2mD_AbeSNUF-UM",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "buffalo-projects-4ca32.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "buffalo-projects-4ca32",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "buffalo-projects-4ca32.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "743505028738",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:743505028738:web:1dbf0a880cdf61a1c2f69b",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-TH1ST7E7EC"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Initialize Analytics only if supported (browser environment)
let analytics: any = null;
if (typeof window !== 'undefined') {
  isSupported().then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  });
}

export { analytics };

// Development emulator setup (commented out for production)
// Note: Emulator setup disabled for production Firebase integration
if (false && import.meta.env.DEV && typeof window !== 'undefined') {
  // Only connect to emulators in development and if not already connected
  try {
    connectAuthEmulator(auth, 'http://localhost:9099');
    connectFirestoreEmulator(db, 'localhost', 8080);
    connectStorageEmulator(storage, 'localhost', 9199);
  } catch (error) {
    // Emulators might already be connected, ignore connection errors
    console.log('Firebase emulators connection info:', error);
  }
}

export default app;