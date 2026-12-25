"use client";

// What <Link prefetch> passes. A plain router.prefetch is "auto", which for a
// dynamic page with no loading boundary fetches nothing a click can use.
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { PROJECTS_PATH } from "@/lib/pagePaths";
import { useAuthStore } from "@/stores/authStore";

/*
 * Makes the signed-in pages open at once from anywhere in the shell. Once
 * someone is signed in it fetches those pages, and the sidebar's places,
 * ahead. What they read (into the one cache in profile/ownerReads) is the
 * whole account, so it is read ahead only for someone already in their own
 * pages; anywhere else, pointing at, touching or focusing a link reads what
 * that one page shows before the click lands. After a move, focus that the
 * move threw away goes back to the link you used, or to the new page's title.
 * Renders nothing.
 */

/** Your own pages: dynamic, so Next fetches them ahead only when asked. */
const YOURS = [PROJECTS_PATH, "/saved", "/agents"] as const;
/**
 * Buffalo's places in the sidebar. Links prefetch on intent only (server
 * cost, 12/04); for someone signed in, who moves between them all day, the
 * four are fetched once ahead so the first visit is as quick as the next.
 */
const PLACES = ["/jobs", "/events", "/organizations", "/funding"] as const;
const FULL = { kind: PrefetchKind.FULL };
/** Where someone is among their own pages, and likely to open the next. */
const AMONG_YOURS = /^\/(?:(?:projects|saved|agents)\/?$|b\/)/u;
const PROJECT_PATH = /^\/b\/([^/]+)\/([^/]+)\/?$/u;

function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(run, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 600);
  return () => window.clearTimeout(id);
}

/**
 * Someone this browser remembers as signed in: start auth now. Their own
 * pages read nothing until it settles, and the account button that starts
 * it on idle is not drawn for a person with a name and no picture, which
 * left Projects on "Opening your projects…" after a full load.
 */
export function useRememberedAuth(): void {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const initialize = useAuthStore((state) => state.initialize);
  useEffect(() => {
    if (uid && !initialized) {
      void initialize();
    }
  }, [uid, initialized, initialize]);
}

/** What the warm-up reads, loaded on use. A test passes its own. */
export interface Warm {
  readonly everything: (uid: string) => Promise<void>;
  readonly page: (uid: string, page: URL) => Promise<void>;
}

const WARM: Warm = {
  everything: async (uid) =>
    (await import("@/profile/ownerData")).warmOwnerReads(uid),
  page: async (uid, page) =>
    (await import("@/profile/ownerData")).warmOwnerPage(uid, page),
};

export function SignedInWarmup({ warm = WARM }: { warm?: Warm }) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const router = useRouter();
  const pathname = usePathname();
  const amongYours = AMONG_YOURS.test(pathname ?? "");
  useRememberedAuth();

  useEffect(() => {
    if (!uid) {
      return undefined;
    }
    return whenIdle(() => {
      [...YOURS, ...PLACES].forEach((href) => router.prefetch(href, FULL));
    });
  }, [uid, router]);

  useEffect(() => {
    if (!uid || !amongYours) {
      return undefined;
    }
    return whenIdle(() => {
      void warm.everything(uid).catch(() => undefined);
    });
  }, [uid, amongYours, warm]);

  useEffect(() => {
    if (!uid) {
      return undefined;
    }
    const warmed = new Set<string>();
    const onIntent = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      const link =
        target?.closest<HTMLAnchorElement>("a[href]") ??
        target
          ?.closest("main tr, main li")
          ?.querySelector<HTMLAnchorElement>('a[href^="/b/"]') ??
        null;
      if (!link || link.origin !== window.location.origin) {
        return;
      }
      const path = link.pathname;
      if ((YOURS as readonly string[]).includes(path)) {
        router.prefetch(path, FULL);
        void warm.page(uid, new URL(link.href)).catch(() => undefined);
        return;
      }
      const project = PROJECT_PATH.exec(path);
      if (!project || warmed.has(path)) {
        return;
      }
      warmed.add(path);
      router.prefetch(path, FULL);
      void import("@/profile/ownerData")
        .then(({ warmOwnProject }) =>
          warmOwnProject(
            uid,
            decodeURIComponent(project[1] ?? ""),
            decodeURIComponent(project[2] ?? ""),
          ),
        )
        .catch(() => undefined);
    };
    document.addEventListener("pointerover", onIntent, { passive: true });
    document.addEventListener("focusin", onIntent);
    document.addEventListener("touchstart", onIntent, { passive: true });
    return () => {
      document.removeEventListener("pointerover", onIntent);
      document.removeEventListener("focusin", onIntent);
      document.removeEventListener("touchstart", onIntent);
    };
  }, [uid, router, warm]);

  usePreservedFocus(pathname);
  return null;
}

/*
 * Kept outside the component: moving between page groups mounts the shell,
 * and this with it, anew.
 */
let shellHref: string | null = null;
let shownPath: string | null = null;

/**
 * Moving between page groups mounts the shell anew, which drops focus to the
 * body. It goes back to the shell link that had it, or, when the move started
 * in the page, to the new page's title.
 */
function usePreservedFocus(pathname: string | null) {
  useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const link = target?.closest<HTMLAnchorElement>(
        "[data-public-sidebar] a[href], [data-public-bar] a[href]",
      );
      shellHref = link ? link.getAttribute("href") : null;
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);

  useEffect(() => {
    const moved = shownPath !== null && shownPath !== pathname;
    shownPath = pathname;
    if (!moved) {
      return undefined;
    }
    const frame = window.requestAnimationFrame(() => {
      const lost =
        !document.activeElement || document.activeElement === document.body;
      if (!lost) {
        return;
      }
      const back = shellHref
        ? document.querySelector<HTMLAnchorElement>(
            `[data-public-sidebar] a[href="${CSS.escape(shellHref)}"]`,
          )
        : null;
      if (back?.offsetParent) {
        back.focus({ preventScroll: true });
        return;
      }
      const title = document.querySelector<HTMLElement>("main h1");
      if (title) {
        if (!title.hasAttribute("tabindex")) {
          title.setAttribute("tabindex", "-1");
        }
        title.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);
}
