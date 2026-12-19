/**
 * Waits for `work`, but never longer than `ms`. App Hosting serves from Cloud
 * Run with CPU throttled once a response is sent, so a count scheduled with
 * `after()` never finishes there: counters run before the response, and this
 * bounds what a slow limiter or Firestore write can cost the visitor.
 */
export async function within(
  work: Promise<void> | void,
  ms: number,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      work,
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
