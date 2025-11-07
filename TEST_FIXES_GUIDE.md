# Test Suite Fixes Guide

**Date**: November 3, 2025
**Status**: 60/61 tests passing, 12 suites failing (configuration issues)
**Goal**: Get to 100% passing tests

---

## 🎯 Current State

**Test Results** (from `npm run test:coverage`):

```
✅ Test Files: 12 passed | 12 failed (24 total)
✅ Tests: 60 passed | 1 failed (61 total)
⚠️ Duration: 36.31s
```

**Failures Breakdown**:

- ✅ **1 trivial test logic issue** - FIXED! (geminiService.test.ts)
- ⚠️ **11 Firebase mocking issues** - Need configuration
- ⚠️ **1 missing package** - Need to install `@firebase/rules-unit-testing`

---

## ✅ Issue 1: Object Comparison Test (FIXED)

**File**: `src/services/__tests__/geminiService.test.ts:42`
**Error**: `expected { …(4) } to be { …(4) } // Object.is equality`
**Fix**: Changed `.toBe(first)` to `.toStrictEqual(first)`
**Status**: ✅ **COMPLETE**

---

## ⚠️ Issue 2: Missing Firebase Testing Package

**Error**:

```
Error: Failed to resolve import "@firebase/rules-unit-testing"
```

**Files Affected**:

- `src/test/integration/firestore.rules.test.ts`
- `src/test/integration/storage.rules.test.ts`

**Fix**:

```bash
npm install --save-dev @firebase/rules-unit-testing
```

**Estimated Time**: 2 minutes

---

## ⚠️ Issue 3: Firebase Mocking Strategy (MAIN ISSUE)

### Problem

11 test suites are failing with Firebase-related errors:

**Error Type 1**: "Cannot access 'X' before initialization"

```
Error: [vitest] There was an error when mocking a module.
ReferenceError: Cannot access 'addDoc' before initialization
```

**Error Type 2**: "Missing required Firebase configuration"

```
Error: Missing required Firebase configuration: apiKey, authDomain, projectId...
```

### Files Affected

**Component Tests** (3 files):

- `src/components/navigation/PlatformNav.test.tsx`
- `src/components/workspace/WorkspaceSharePanel.test.tsx`
- `src/components/workspace/BusinessModelCanvas.test.tsx`

**Store Tests** (2 files):

- `src/stores/__tests__/authStore.test.ts`
- `src/stores/__tests__/workspaceStore.test.ts`

**Service Tests** (4 files):

- `src/services/__tests__/commentService.test.ts`
- `src/services/__tests__/firebaseDatabase.test.ts`
- `src/services/__tests__/firebaseDatabase.documents.test.ts`
- `src/services/__tests__/notificationService.test.ts`

### Root Cause

Vitest doesn't know how to handle Firebase modules in the test environment. The tests are trying to:

1. Import Firebase modules (`firebase/firestore`, `firebase/auth`, etc.)
2. Mock them using `vi.mock()`
3. But the mocking is happening AFTER module initialization

This creates a **hoisting problem** where `vi.mock()` tries to replace modules that are already being initialized.

### Solution Options

#### Option A: Use Firebase Test Environment (Recommended for Integration Tests)

**When to use**: Integration tests that need real Firebase behavior
**Files**: `firestore.rules.test.ts`, `storage.rules.test.ts`

**Setup**:

```bash
# 1. Install Firebase testing tools
npm install --save-dev @firebase/rules-unit-testing

# 2. Start Firebase emulator for tests
firebase emulators:start --only firestore,auth,storage

# 3. Run integration tests
npm run test:integration
```

**Pros**:

- Tests real Firebase behavior
- Tests security rules
- High confidence

**Cons**:

- Slower (needs emulator)
- More complex setup
- Requires Firebase CLI

#### Option B: Mock Firebase Modules (Recommended for Unit Tests)

**When to use**: Unit tests for services, stores, components
**Files**: All other failing tests

**Setup**:

1. **Create test setup file**: `src/test/setup/firebase-mocks.ts`

```typescript
import { vi } from "vitest";

// Mock Firestore
export const mockFirestore = {
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  addDoc: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  onSnapshot: vi.fn(),
};

// Mock Auth
export const mockAuth = {
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChanged: vi.fn(),
  currentUser: null,
};

// Mock Storage
export const mockStorage = {
  ref: vi.fn(),
  uploadBytes: vi.fn(),
  getDownloadURL: vi.fn(),
  deleteObject: vi.fn(),
};

// Mock Firebase App
export const mockFirebaseApp = {
  name: "[DEFAULT]",
  options: {},
  automaticDataCollectionEnabled: false,
};

// Setup global mocks
vi.mock("firebase/firestore", () => mockFirestore);
vi.mock("firebase/auth", () => mockAuth);
vi.mock("firebase/storage", () => mockStorage);
vi.mock("firebase/app", () => ({
  initializeApp: vi.fn(() => mockFirebaseApp),
  getApp: vi.fn(() => mockFirebaseApp),
}));
```

2. **Update `vitest.config.ts`**:

```typescript
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: [
      "./src/test/setup/firebase-mocks.ts", // Add this line
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: [
        "node_modules/",
        "src/test/",
        "**/*.test.{ts,tsx}",
        "**/*.spec.{ts,tsx}",
      ],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
```

3. **Add test environment variables**:

Create `.env.test`:

```bash
# Test environment variables
NEXT_PUBLIC_FIREBASE_API_KEY=test-api-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=test-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=test-project
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=test-project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789012
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789012:web:test
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=G-TEST
```

Update `vitest.config.ts` to load test env:

```typescript
import { defineConfig, loadEnv } from "vitest/config";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    // ... rest of config
    define: {
      "process.env": env,
    },
  };
});
```

4. **Fix individual test files**:

For tests that import Firebase modules directly, update the mocking strategy:

**Before** (fails with hoisting error):

```typescript
vi.mock("firebase/firestore", () => ({
  addDoc: vi.fn(),
  // ...
}));
```

**After** (works with proper mock factory):

```typescript
vi.mock("firebase/firestore", async () => {
  const actual = await vi.importActual("firebase/firestore");
  return {
    ...actual,
    addDoc: vi.fn(),
    collection: vi.fn(),
    doc: vi.fn(),
  };
});
```

**Pros**:

- Fast tests
- No external dependencies
- Good for unit testing

**Cons**:

- Not testing real Firebase
- Need to maintain mocks
- Can miss integration bugs

#### Option C: Hybrid Approach (RECOMMENDED)

Use **Option B (mocks)** for unit tests, **Option A (emulator)** for integration tests.

**Test Organization**:

```
src/
├── services/__tests__/           # Unit tests (mocked Firebase)
├── stores/__tests__/              # Unit tests (mocked Firebase)
├── components/**/*.test.tsx       # Unit tests (mocked Firebase)
└── test/integration/              # Integration tests (real Firebase emulator)
```

**Benefits**:

- Fast unit tests (mocked)
- High-confidence integration tests (emulator)
- Best of both worlds

---

## 🔧 Implementation Steps

### Step 1: Install Missing Dependency (2 min)

```bash
npm install --save-dev @firebase/rules-unit-testing
```

### Step 2: Create Firebase Mocks (15 min)

1. Create `src/test/setup/firebase-mocks.ts` with the mock code above
2. Update `vitest.config.ts` to use the setup file
3. Create `.env.test` with test credentials

### Step 3: Update Failing Tests (30 min)

For each failing test file, update the Firebase mocks to use the async import pattern:

**Files to update**:

- `src/stores/__tests__/authStore.test.ts`
- `src/stores/__tests__/workspaceStore.test.ts`
- `src/services/__tests__/commentService.test.ts`
- `src/services/__tests__/firebaseDatabase.test.ts`
- `src/services/__tests__/firebaseDatabase.documents.test.ts`
- `src/services/__tests__/notificationService.test.ts`

**Pattern**:

```typescript
// At the top of each test file
vi.mock("firebase/firestore", async () => {
  const actual = await vi.importActual("firebase/firestore");
  return {
    ...actual,
    // Mock only what you need
    addDoc: vi.fn(),
    collection: vi.fn(() => ({ id: "test-collection" })),
    doc: vi.fn(() => ({ id: "test-doc" })),
  };
});
```

### Step 4: Verify Component Tests (15 min)

Component tests failing due to missing Firebase config:

- `PlatformNav.test.tsx`
- `WorkspaceSharePanel.test.tsx`
- `BusinessModelCanvas.test.tsx`

These likely import components that import Firebase. Options:

1. **Mock the Firebase service layer** instead of Firebase SDK
2. **Provide test Firebase config** via env
3. **Mock the components' Firebase dependencies**

**Recommended**: Mock at the service layer:

```typescript
// In component test files
vi.mock("@/services/firebase", () => ({
  isFirebaseConfigured: vi.fn(() => false), // Simulate no Firebase
  db: null,
  auth: null,
  storage: null,
}));
```

### Step 5: Run Tests Again (1 min)

```bash
npm run test:coverage
```

**Expected Result**:

```
✅ Test Files: 24 passed (24)
✅ Tests: 61 passed (61)
⚠️ Coverage: ~50-60% (baseline established)
```

---

## 📊 Expected Test Coverage After Fixes

| Area             | Current Tests               | Expected Coverage |
| ---------------- | --------------------------- | ----------------- |
| **Domain Layer** | ✅ Excellent                | 80-90%            |
| **Services**     | ⚠️ Failing (mocking issues) | 70-80%            |
| **Stores**       | ⚠️ Failing (mocking issues) | 60-70%            |
| **Components**   | ⚠️ Minimal                  | 40-50%            |
| **Utils**        | ✅ Good                     | 70-80%            |
| **Integration**  | ⚠️ Missing package          | 0% (will add)     |

**Overall Expected**: 60-70% coverage after fixes

---

## 🎯 Long-Term Testing Strategy

### Phase 1: Fix Current Tests (This Week)

- ✅ Fix trivial test issue (DONE)
- ⚠️ Install missing package
- ⚠️ Set up Firebase mocking
- ⚠️ Fix all failing tests
- **Goal**: 100% passing tests

### Phase 2: Increase Coverage (Next Week)

- Add more component tests
- Add more service edge cases
- Add integration tests with emulator
- **Goal**: 80% coverage

### Phase 3: E2E Testing (Week After)

- Set up Playwright with Firebase emulator
- Test critical user flows
- Test auth flows
- **Goal**: All critical paths tested

---

## 🚀 Quick Start Commands

```bash
# 1. Install missing dependency
npm install --save-dev @firebase/rules-unit-testing

# 2. Create test environment file
cat > .env.test << EOF
NEXT_PUBLIC_FIREBASE_API_KEY=test-api-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=test-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=test-project
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=test-project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789012
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789012:web:test
EOF

# 3. Run tests
npm run test:coverage

# 4. Watch mode for development
npm run test:watch
```

---

## 📋 Checklist

### Immediate Fixes

- [x] Fix geminiService.test.ts object comparison (DONE)
- [ ] Install @firebase/rules-unit-testing
- [ ] Create firebase-mocks.ts setup file
- [ ] Create .env.test
- [ ] Update vitest.config.ts

### Test Fixes

- [ ] Fix authStore.test.ts
- [ ] Fix workspaceStore.test.ts
- [ ] Fix commentService.test.ts
- [ ] Fix firebaseDatabase.test.ts
- [ ] Fix firebaseDatabase.documents.test.ts
- [ ] Fix notificationService.test.ts
- [ ] Fix PlatformNav.test.tsx
- [ ] Fix WorkspaceSharePanel.test.tsx
- [ ] Fix BusinessModelCanvas.test.tsx
- [ ] Fix firestore.rules.test.ts
- [ ] Fix storage.rules.test.ts

### Verification

- [ ] Run `npm test` - all pass
- [ ] Run `npm run test:coverage` - measure baseline
- [ ] Document coverage percentage
- [ ] Set coverage thresholds in vitest.config.ts

---

## 💡 Pro Tips

1. **Run tests in watch mode** while fixing: `npm run test:watch`
2. **Fix one test file at a time** - easier to debug
3. **Start with simplest tests first** - build confidence
4. **Use `it.only()` or `describe.only()`** to focus on one test
5. **Check existing passing tests** for mocking patterns to copy
6. **Commit after each fixed test file** - incremental progress

---

## 📚 Resources

- **Vitest Mocking Guide**: https://vitest.dev/guide/mocking.html
- **Firebase Testing**: https://firebase.google.com/docs/rules/unit-tests
- **Vitest Config**: https://vitest.dev/config/
- **Your Firebase Mocking Strategy**: `docs/testing/firebase-mocking-strategy.md`

---

**Status**: Ready to implement fixes
**Estimated Time**: 1-2 hours total
**Impact**: Unlock full test suite, establish coverage baseline

🦬 Let's get to 100% passing tests!
