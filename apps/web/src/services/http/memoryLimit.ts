interface Window {
  count: number;
  reset: number;
}
interface WindowPolicy {
  limit: number;
  windowMs: number;
  eviction: "lru" | "insertion";
}

/** Both limiter adapters use the same bounded fixed-window fallback engine. */
export function createMemoryLimiter(capacity = 10_000) {
  const windows = new Map<string, Window>();
  return (key: string, policy: WindowPolicy, now = Date.now()) => {
    let window = windows.get(key);
    if (!window || window.reset <= now) {
      if (policy.eviction === "lru") {
        windows.delete(key);
      }
      if (windows.size >= capacity) {
        if (policy.eviction === "insertion") {
          for (const [candidate, value] of windows) {
            if (value.reset <= now) {
              windows.delete(candidate);
            }
          }
        }
        if (windows.size >= capacity) {
          const oldest = windows.keys().next().value;
          if (oldest !== undefined) {
            windows.delete(oldest);
          }
        }
      }
      window = { count: 1, reset: now + policy.windowMs };
      windows.set(key, window);
    } else {
      window.count += 1;
      if (policy.eviction === "lru") {
        windows.delete(key);
        windows.set(key, window);
      }
    }
    return {
      allowed: window.count <= policy.limit,
      limit: policy.limit,
      remaining: Math.max(0, policy.limit - window.count),
      reset: window.reset,
    };
  };
}
