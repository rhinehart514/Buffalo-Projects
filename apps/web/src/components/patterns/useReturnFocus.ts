"use client";

import { useEffect } from "react";

/**
 * Give focus back to whatever had it when this mounted, once it unmounts: a
 * panel or menu closing returns you to what opened it. Only when focus was
 * still inside it or fell to the page, never away from somewhere you went.
 *
 * Modal sheets get this from the `Dialog` engine; this is the one copy for
 * non-modal panels (`Panel`) and in-place asks. `null` turns it off.
 */
export function useReturnFocus(
  inside: { readonly current: HTMLElement | null } | null,
) {
  useEffect(() => {
    if (!inside) {
      return undefined;
    }
    const from = document.activeElement;
    const node = inside.current;
    return () => {
      const now = document.activeElement;
      const lost = !now || now === document.body || node?.contains(now);
      if (lost && from instanceof HTMLElement && from.isConnected) {
        from.focus();
      }
    };
  }, [inside]);
}
