import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import "@testing-library/jest-dom";

import type * as NextLinkModule from "next/link";

import {
  allowAllRobots,
  setDefaultRobotsGuard,
} from "../jobs/collectors/robots";

import { clearLiveServiceKeys } from "./live-service-env";

// Unit tests never talk to live AI or admin services, whatever the shell or a
// local env file holds. Tests opt in per case with vi.stubEnv.
clearLiveServiceKeys();

// Collector tests inject their own fetcher and never reach a real
// robots.txt; tests of the guard pass one with `robots:` explicitly.
setDefaultRobotsGuard(allowAllRobots);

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

// Cleanup after each test
afterEach(() => {
  cleanup();
});

// next-view-transitions' Link/router need a mounted App Router (its
// useTransitionRouter calls next/navigation's useRouter, which throws in
// jsdom). Tests render the plain next/link instead — the transition layer
// is browser behavior, not what component tests assert.
vi.mock("next-view-transitions", async () => {
  const link = await vi.importActual<typeof NextLinkModule>("next/link");
  return {
    Link: link.default,
    ViewTransitions: ({ children }: { children: unknown }) => children,
    useTransitionRouter: () => ({
      push: vi.fn(),
      replace: vi.fn(),
      back: vi.fn(),
      prefetch: vi.fn(),
    }),
  };
});

// Ensure localStorage is available in Node test environment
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

// Mock IntersectionObserver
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

// Mock ResizeObserver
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

// Builder profiles are closed in production unless PUBLIC_PROFILES_OPEN is
// "true". Tests keep checking the visibility rules that apply once they
// reopen; publicProfilesClosed.test.ts checks the closed state.
process.env["PUBLIC_PROFILES_OPEN"] = "true";
