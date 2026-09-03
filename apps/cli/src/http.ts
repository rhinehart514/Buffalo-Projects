const DEFAULT_HTTP_TIMEOUT_MS = 15_000;

interface BoundedFetchOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export function boundedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: BoundedFetchOptions = {},
): Promise<Response> {
  const deadline = AbortSignal.timeout(
    options.timeoutMs ?? DEFAULT_HTTP_TIMEOUT_MS,
  );
  const signal = init.signal
    ? AbortSignal.any([init.signal, deadline])
    : deadline;
  return (options.fetchImpl ?? fetch)(input, { ...init, signal });
}
