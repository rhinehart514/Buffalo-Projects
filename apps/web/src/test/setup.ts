import { afterEach, vi } from "vitest";

import { clearLiveServiceKeys } from "./live-service-env";

// Only a test with a DOM can render, and loading Testing Library for the plain
// logic tests cost most of their setup time.
if (typeof document !== "undefined") {
  const { cleanup, configure } = await import("@testing-library/react");
  await import("@testing-library/jest-dom");
  // Test files run in parallel, so a loaded machine can take longer than
  // Testing Library's 1s default to settle a findBy or waitFor.
  configure({ asyncUtilTimeout: 5000 });
  const { pagePerson } = await import("@/services/http/pagePerson");
  afterEach(() => {
    cleanup();
    // Each test is a new page, whoever the last one had signed in.
    pagePerson.newPage();
    document.documentElement.style.removeProperty("display");
  });
}

// Unit tests never talk to live AI or admin services, whatever the shell or a
// local env file holds. Tests opt in per case with vi.stubEnv.
clearLiveServiceKeys();

const originalStderrWrite = process.stderr.write.bind(process.stderr);
const suppressedStderrPatterns = [/Could not parse CSS stylesheet/];

process.stderr.write = ((chunk, encoding, callback) => {
  const output =
    typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");

  if (suppressedStderrPatterns.some((pattern) => pattern.test(output.trim()))) {
    if (typeof encoding === "function") {
      encoding();
    } else {
      callback?.();
    }
    return true;
  }

  return originalStderrWrite(chunk, encoding as never, callback);
}) as typeof process.stderr.write;

const createMemoryStorage = (): Storage => {
  const store = new Map<string, string>();

  return {
    get length() {
      return store.size;
    },
    clear: () => {
      store.clear();
    },
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  } as Storage;
};

const memoryStorage = createMemoryStorage();

vi.stubGlobal("localStorage", memoryStorage);

if (typeof window !== "undefined") {
  Object.defineProperty(window, "localStorage", {
    value: memoryStorage,
    configurable: true,
  });
}

// Use a stable browser shim so resetAllMocks/restoreAllMocks cannot erase it.
if (typeof window !== "undefined") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}

global.IntersectionObserver = vi.fn().mockImplementation(
  (): IntersectionObserver =>
    ({
      root: null,
      rootMargin: "",
      thresholds: [],
      observe: vi.fn(),
      unobserve: vi.fn(),
      disconnect: vi.fn(),
      takeRecords: () => [],
    }) as unknown as IntersectionObserver,
);

class MockResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

const resizeObserver = MockResizeObserver;

if (typeof global.ResizeObserver === "undefined") {
  global.ResizeObserver = resizeObserver as unknown as typeof ResizeObserver;
}

if (
  typeof window !== "undefined" &&
  typeof window.ResizeObserver === "undefined"
) {
  Object.defineProperty(window, "ResizeObserver", {
    value: resizeObserver,
    configurable: true,
  });
}
