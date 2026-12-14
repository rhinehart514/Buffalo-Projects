import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import "@testing-library/jest-dom";

import { clearLiveServiceKeys } from "./live-service-env";

// Test files run in parallel, so a loaded machine can take longer than
// Testing Library's 1s default to settle a findBy or waitFor.
configure({ asyncUtilTimeout: 5000 });

// Unit tests never talk to live AI or admin services, whatever the shell or a
// local env file holds. Tests opt in per case with vi.stubEnv.
clearLiveServiceKeys();

// NumberFlow draws its digits in a declarative shadow root, which jsdom leaves
// inside an inert <template>, so no query can read the number. Tests read the
// number as text, formatted the way NumberFlow formats it.
vi.mock("@number-flow/react", async () => {
  const { createElement } = await import("react");
  return {
    default: ({
      value,
      prefix = "",
      suffix = "",
      format,
    }: {
      value: number;
      prefix?: string;
      suffix?: string;
      format?: Intl.NumberFormatOptions;
    }) =>
      createElement(
        "span",
        null,
        `${prefix}${new Intl.NumberFormat("en-US", format).format(value)}${suffix}`,
      ),
  };
});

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

afterEach(() => {
  cleanup();
});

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
