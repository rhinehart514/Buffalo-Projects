import { useEffect, useState } from "react";

const IDLE_TIMEOUT_MS = 2000;
const INTERACTIONS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

/**
 * True once the page has finished loading and the main thread is idle, or as
 * soon as the visitor touches anything. MapLibre is about 1 MB of script plus
 * WebGL setup; starting it during hydration delays the list people read first.
 * Browsers without requestIdleCallback mount right away.
 */
export function useMapMountWhenIdle(): boolean {
  const [mount, setMount] = useState(false);

  useEffect(() => {
    if (typeof window.requestIdleCallback !== "function") {
      setMount(true);
      return;
    }
    let idleHandle: number | undefined;
    const start = () => setMount(true);
    const schedule = () => {
      idleHandle = window.requestIdleCallback(start, {
        timeout: IDLE_TIMEOUT_MS,
      });
    };
    if (document.readyState === "complete") {
      schedule();
    } else {
      window.addEventListener("load", schedule, { once: true });
    }
    for (const type of INTERACTIONS) {
      window.addEventListener(type, start, { once: true, passive: true });
    }
    return () => {
      window.removeEventListener("load", schedule);
      for (const type of INTERACTIONS) {
        window.removeEventListener(type, start);
      }
      if (idleHandle !== undefined) {
        window.cancelIdleCallback(idleHandle);
      }
    };
  }, []);

  return mount;
}
