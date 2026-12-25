/** Firebase test doubles installed by vitest.config.ts setupFiles. */

import { vi } from "vitest";

export const mockFirestoreDoc: any = {
  id: "mock-doc-id",
  exists: () => true,
  data: () => ({ mockData: true }),
};

export const mockFirestoreCollection = {
  id: "mock-collection-id",
};

// Mock Timestamp class for instanceof checks
class MockTimestamp {
  seconds: number;
  nanoseconds: number;

  constructor(seconds: number, nanoseconds: number) {
    this.seconds = seconds;
    this.nanoseconds = nanoseconds;
  }

  toDate() {
    return new Date(this.seconds * 1000);
  }

  static now() {
    return new MockTimestamp(Math.floor(Date.now() / 1000), 0);
  }

  static fromDate(date: Date) {
    return new MockTimestamp(Math.floor(date.getTime() / 1000), 0);
  }
}

export const mockFirestoreTimestamp = MockTimestamp;

export const mockCollection = vi.fn(() => mockFirestoreCollection);
export const mockDoc = vi.fn(() => mockFirestoreDoc);
export const mockGetDoc = vi.fn(async () => mockFirestoreDoc);
export const mockGetDocs = vi.fn(async () => ({
  docs: [mockFirestoreDoc],
  empty: false,
  size: 1,
}));
export const mockSetDoc = vi.fn(() => Promise.resolve());
export const mockUpdateDoc = vi.fn(() => Promise.resolve());
export const mockDeleteDoc = vi.fn(() => Promise.resolve());
export const mockAddDoc = vi.fn(async () => mockFirestoreDoc);
export const mockQuery = vi.fn((collection) => collection);
export const mockWhere = vi.fn(() => ({}));
export const mockOrderBy = vi.fn(() => ({}));
export const mockLimit = vi.fn(() => ({}));
export const mockOnSnapshot = vi.fn(() => vi.fn());

export const mockUser = {
  uid: "test-user-id",
  email: "test@example.com",
  displayName: "Test User",
  photoURL: null,
  emailVerified: true,
  getIdToken: vi.fn(async () => "test-token"),
};

export const mockAuth: any = {
  currentUser: mockUser,
  authStateReady: vi.fn(async () => undefined),
  onAuthStateChanged: vi.fn((callback) => {
    callback(mockUser);
    return vi.fn();
  }),
};

export const mockSignInWithEmailAndPassword = vi.fn(async () => ({
  user: mockUser,
}));
export const mockSignInWithCustomToken = vi.fn(async () => ({
  user: mockUser,
}));
export const mockSignOut = vi.fn(() => Promise.resolve());
export const mockOnAuthStateChanged = vi.fn((_auth, callback) => {
  callback(mockUser);
  return vi.fn();
});

export const mockStorageRef = {
  fullPath: "mock/path",
  name: "mock-file",
};

export const mockStorage = { type: "storage" };
export const mockRef = vi.fn(
  (_storage: typeof mockStorage, _path?: string) => mockStorageRef,
);
export const mockUploadBytes = vi.fn(async () => ({ ref: mockStorageRef }));
/** Reports one progress event, then completes, unless a test overrides it. */
export const mockUploadBytesResumable = vi.fn(
  (_ref: typeof mockStorageRef, file: { size: number }) => ({
    snapshot: { ref: mockStorageRef },
    on: (
      _event: string,
      next: (snap: { bytesTransferred: number; totalBytes: number }) => void,
      _error: (reason: Error) => void,
      complete: () => void,
    ) => {
      next({ bytesTransferred: file.size / 2, totalBytes: file.size });
      complete();
    },
  }),
);
export const mockGetDownloadURL = vi.fn(
  async () => "https://example.com/mock-download-url",
);
export const mockDeleteObject = vi.fn(() => Promise.resolve());

export const mockFirebaseApp = {
  name: "[DEFAULT]",
  options: {
    apiKey: "mock-api-key",
    authDomain: "mock-app.firebaseapp.com",
    projectId: "mock-project",
  },
  automaticDataCollectionEnabled: false,
};

export const mockInitializeApp = vi.fn(() => mockFirebaseApp);
export const mockGetApp = vi.fn(() => mockFirebaseApp);
export const mockGetApps = vi.fn(() => [mockFirebaseApp]);

vi.mock("firebase/firestore", () => ({
  getFirestore: vi.fn(() => ({ type: "firestore" })),
  collection: mockCollection,
  doc: mockDoc,
  getDoc: mockGetDoc,
  getDocs: mockGetDocs,
  setDoc: mockSetDoc,
  updateDoc: mockUpdateDoc,
  deleteDoc: mockDeleteDoc,
  addDoc: mockAddDoc,
  query: mockQuery,
  where: mockWhere,
  orderBy: mockOrderBy,
  limit: mockLimit,
  onSnapshot: mockOnSnapshot,
  Timestamp: mockFirestoreTimestamp,
  serverTimestamp: () => mockFirestoreTimestamp.now(),
}));

vi.mock("firebase/auth", () => ({
  getAuth: vi.fn(() => mockAuth),
  signInWithEmailAndPassword: mockSignInWithEmailAndPassword,
  signInWithCustomToken: mockSignInWithCustomToken,
  signOut: mockSignOut,
  onAuthStateChanged: mockOnAuthStateChanged,
}));

vi.mock("firebase/storage", () => ({
  getStorage: vi.fn(() => mockStorage),
  ref: mockRef,
  uploadBytes: mockUploadBytes,
  uploadBytesResumable: mockUploadBytesResumable,
  getDownloadURL: mockGetDownloadURL,
  deleteObject: mockDeleteObject,
}));

vi.mock("firebase/app", () => ({
  initializeApp: mockInitializeApp,
  getApp: mockGetApp,
  getApps: mockGetApps,
}));

/**
 * Configure mock Auth to have no user (signed out)
 */
export function mockAuthSignedOut() {
  mockAuth.currentUser = null;
  mockOnAuthStateChanged.mockImplementation((_auth, callback) => {
    callback(null);
    return vi.fn();
  });
}

/**
 * Configure mock Auth to have a signed-in user
 */
export function mockAuthSignedIn(user = mockUser) {
  mockAuth.currentUser = user;
  mockOnAuthStateChanged.mockImplementation((_auth, callback) => {
    callback(user);
    return vi.fn();
  });
}
