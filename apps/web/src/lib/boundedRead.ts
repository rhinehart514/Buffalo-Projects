type BoundedRead<T> =
  | { readonly status: "resolved"; readonly value: T }
  | { readonly status: "failed"; readonly error: unknown }
  | { readonly status: "timed-out" };

/** Settle a read deadline and observe late rejections without leaking timers. */
export function boundedRead<T>(
  operation: Promise<T>,
  deadlineMs: number,
): Promise<BoundedRead<T>> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(
      () => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve({ status: "timed-out" });
      },
      Math.max(1, deadlineMs),
    );

    void operation.then(
      (value) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve({ status: "resolved", value });
      },
      (error) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve({ status: "failed", error });
      },
    );
  });
}
