/** The navigation cookie is a hint; private APIs still verify the actual token. */
export function createSessionCookieClient(
  fetcher: typeof fetch = (input, init) => fetch(input, init),
) {
  let pending: { active: boolean; promise: Promise<void> } | undefined;
  return (active: boolean): Promise<void> => {
    if (pending?.active === active) {
      return pending.promise;
    }
    const previous = pending?.promise;
    const promise = (async () => {
      await previous?.catch(() => undefined);
      const response = await fetcher("/api/auth/session", {
        method: active ? "POST" : "DELETE",
      });
      if (!response.ok) {
        throw new Error("Failed to update session cookie via API");
      }
    })();
    pending = { active, promise };
    void promise
      .finally(() => {
        if (pending?.promise === promise) {
          pending = undefined;
        }
      })
      .catch(() => undefined);
    return promise;
  };
}

export const setSessionCookie = createSessionCookieClient();
