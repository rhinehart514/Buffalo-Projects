"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type PublicTheme = "light" | "dark";

// Light is applied via the `.landing-light` token scope (globals.css); dark is
// the app's own `.dark` token scope. Both re-declare every semantic token, so a
// subtree carrying one of these classes renders correctly in either register.
const SCOPE_CLASS: Record<PublicTheme, string> = {
  light: "landing-light",
  dark: "dark",
};

const STORAGE_KEY = "bp-landing-theme";

// The route-level default. Dark is the product default, so acquisition surfaces
// (landing AND every info page) open dark — matching /join and /app, so a
// builder moving landing → join → workspace never sees a jarring light↔dark
// flip mid-funnel. The ONE intentional exception is a published builder record
// (/b/[handle]): it stays calm and light, the "page you send" register. A user
// can still flip either with the nav toggle; the choice persists.
function defaultThemeForPath(pathname: string | null): PublicTheme {
  return pathname && pathname.startsWith("/b/") ? "light" : "dark";
}

interface PublicThemeContextValue {
  theme: PublicTheme;
  scopeClass: string;
  toggleTheme: () => void;
  setTheme: (theme: PublicTheme) => void;
}

const PublicThemeContext = createContext<PublicThemeContextValue | null>(null);

/**
 * Wraps the whole public subtree. Applies the active theme's token scope class
 * to a wrapper element so every descendant — the landing AND every info page —
 * resolves its semantic tokens (bg-background, text-foreground, …) to the right
 * register. The toggle lives in the shared nav via `usePublicTheme`.
 *
 * Default is light; the choice persists to localStorage across visits.
 */
export function PublicThemeProvider({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const pathname = usePathname();
  const routeDefault = defaultThemeForPath(pathname);
  const [theme, setThemeState] = useState<PublicTheme>(routeDefault);

  // Hydrate from an explicit prior choice after mount (SSR renders the route
  // default). If the visitor never toggled, the route default stands — so a
  // first-time builder always gets the dark acquisition surface.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        setThemeState(saved);
      } else {
        setThemeState(routeDefault);
      }
    } catch {
      // storage blocked — stay on the route default
    }
  }, [routeDefault]);

  const setTheme = useCallback((next: PublicTheme) => {
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage blocked — toggle still works for the session
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((current) => {
      const next = current === "light" ? "dark" : "light";
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // storage blocked — toggle still works for the session
      }
      return next;
    });
  }, []);

  const scopeClass = SCOPE_CLASS[theme];

  const value = useMemo<PublicThemeContextValue>(
    () => ({ theme, scopeClass, toggleTheme, setTheme }),
    [theme, scopeClass, toggleTheme, setTheme],
  );

  return (
    <PublicThemeContext.Provider value={value}>
      <div className={`${scopeClass}${className ? ` ${className}` : ""}`}>
        {children}
      </div>
    </PublicThemeContext.Provider>
  );
}

export function usePublicTheme(): PublicThemeContextValue {
  const ctx = useContext(PublicThemeContext);
  if (!ctx) {
    throw new Error("usePublicTheme must be used within a PublicThemeProvider");
  }
  return ctx;
}
