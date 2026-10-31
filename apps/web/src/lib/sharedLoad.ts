/**
 * Share one in-flight load per key between concurrent callers. A load that has
 * not settled within `shareMs` stops being shared, so the next caller starts
 * its own instead of waiting on a call that may never return (a frozen
 * function can wake with a Firestore call stuck for minutes).
 */
export function createSharedLoads<K>(shareMs: number) {
  const inflight = new Map<K, Promise<unknown>>();

  return function shared<T>(key: K, start: () => Promise<T>): Promise<T> {
    // SAFETY: each key has exactly one loader shape, so the in-flight promise
    // for a key always resolves to that key's value type.
    const existing = inflight.get(key) as Promise<T> | undefined;
    if (existing) {
      return existing;
    }
    const read = start();
    inflight.set(key, read);
    const forget = () => {
      clearTimeout(expiry);
      if (inflight.get(key) === read) {
        inflight.delete(key);
      }
    };
    const expiry = setTimeout(forget, shareMs);
    expiry.unref?.();
    void read.then(forget, forget);
    return read;
  };
}
