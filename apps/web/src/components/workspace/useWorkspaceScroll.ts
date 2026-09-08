"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/** Next restores the window; this shell scrolls its content pane instead. */
export function useWorkspaceScroll(pathname: string) {
  const positions = useRef(new Map<string, number>());
  const returning = useRef(false);
  const previousPath = useRef(pathname);

  useEffect(() => {
    const onPopState = () => {
      returning.current = window.location.pathname !== previousPath.current;
      if (!returning.current && window.location.hash) {
        try {
          document
            .getElementById(decodeURIComponent(window.location.hash.slice(1)))
            ?.scrollIntoView({ behavior: "instant", block: "start" });
        } catch {
          // Ignore malformed fragments.
        }
      }
    };
    const onAnchorClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const link =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>("a[href]")
          : null;
      if (!link || link.target || link.hasAttribute("download")) {
        return;
      }
      const url = new URL(link.href);
      if (
        url.origin !== window.location.origin ||
        url.pathname !== window.location.pathname ||
        url.search !== window.location.search ||
        !url.hash
      ) {
        return;
      }
      let section: HTMLElement | null;
      try {
        section = document.getElementById(
          decodeURIComponent(url.hash.slice(1)),
        );
      } catch {
        return;
      }
      if (
        !section ||
        !document.getElementById("main-content")?.contains(section)
      ) {
        return;
      }
      event.preventDefault();
      // Native fragment navigation creates a null history state, which Next's
      // router cannot restore when returning from another page.
      if (window.location.hash !== url.hash) {
        window.history.pushState(window.history.state, "", url.href);
      }
      section.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
      if (!section.hasAttribute("tabindex")) {
        section.setAttribute("tabindex", "-1");
      }
      section.focus({ preventScroll: true });
    };
    window.addEventListener("popstate", onPopState);
    document.addEventListener("click", onAnchorClick);
    return () => {
      window.removeEventListener("popstate", onPopState);
      document.removeEventListener("click", onAnchorClick);
    };
  }, []);

  useLayoutEffect(() => {
    const pane = document.getElementById("main-content");
    if (!pane) {
      return;
    }
    const changed = previousPath.current !== pathname;
    const target = returning.current
      ? (positions.current.get(pathname) ?? 0)
      : 0;
    const restore = returning.current;
    previousPath.current = pathname;
    returning.current = false;
    let applying = true;
    let frame = 0;
    let hash = "";
    try {
      hash = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      // An invalid fragment has no matching section.
    }

    const remember = () => {
      if (!applying) {
        positions.current.set(pathname, pane.scrollTop);
      }
    };
    const finish = () => {
      applying = false;
      observer.disconnect();
      resize.disconnect();
    };
    const apply = () => {
      if (!applying) {
        return;
      }
      const section = hash ? document.getElementById(hash) : null;
      if (section && pane.contains(section) && !restore) {
        section.scrollIntoView({ behavior: "instant", block: "start" });
        finish();
      } else {
        pane.scrollTo({ top: target, behavior: "instant" });
        // Data-backed pages may initially render a shorter loading state.
        if (
          (!hash || restore) &&
          pane.scrollHeight - pane.clientHeight >= target
        ) {
          finish();
        }
      }
    };
    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(apply);
    };
    const observer = new MutationObserver(schedule);
    const resize = new ResizeObserver(schedule);
    observer.observe(pane, { childList: true, subtree: true });
    resize.observe(pane);
    if (pane.firstElementChild) {
      resize.observe(pane.firstElementChild);
    }
    // Explicit user input always takes precedence over delayed restoration.
    const interrupt = () => finish();
    pane.addEventListener("wheel", interrupt, { passive: true });
    pane.addEventListener("touchstart", interrupt, { passive: true });
    pane.addEventListener("keydown", interrupt);
    pane.addEventListener("scroll", remember, { passive: true });
    if (changed) {
      pane.focus({ preventScroll: true });
    }
    schedule();
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      pane.removeEventListener("scroll", remember);
      pane.removeEventListener("wheel", interrupt);
      pane.removeEventListener("touchstart", interrupt);
      pane.removeEventListener("keydown", interrupt);
    };
  }, [pathname]);
}
