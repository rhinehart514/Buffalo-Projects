import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {
  PathnameContext,
  SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import type { ReactNode } from "react";

/** An App Router that records where it was asked to go. */
export function recordingRouter(): AppRouterInstance & { visits: string[] } {
  const visits: string[] = [];
  return {
    visits,
    back: () => undefined,
    forward: () => undefined,
    refresh: () => undefined,
    push: (href) => void visits.push(href),
    replace: (href) => void visits.push(href),
    prefetch: () => undefined,
  };
}

/**
 * Mounts a component inside the same contexts Next's App Router provides, so
 * `usePathname` and `useRouter` work in jsdom without replacing the module.
 */
export function NextRouterFrame({
  pathname,
  search = "",
  router = recordingRouter(),
  children,
}: {
  pathname: string;
  /** What `useSearchParams` reads: "on=today". */
  search?: string;
  router?: AppRouterInstance;
  children: ReactNode;
}) {
  return (
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value={pathname}>
        <SearchParamsContext.Provider value={new URLSearchParams(search)}>
          {children}
        </SearchParamsContext.Provider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>
  );
}
