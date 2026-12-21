"use client";

import {
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

import sheet from "./Sheet.module.css";

import { Dialog, Drawer } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";

/** How far the sheet travels as it opens: a share of the way from its opener. */
const TRAVEL = 0.18;

/**
 * The offset from the middle of the window to the control that has focus (the
 * one just pressed), scaled down: the sheet starts a little toward it.
 */
function originOffset(): { x: number; y: number } {
  if (typeof document === "undefined") {
    return { x: 0, y: 0 };
  }
  const opener = document.activeElement;
  if (!(opener instanceof HTMLElement) || opener === document.body) {
    return { x: 0, y: 0 };
  }
  const box = opener.getBoundingClientRect();
  return {
    x: (box.left + box.width / 2 - window.innerWidth / 2) * TRAVEL,
    y: (box.top + box.height / 2 - window.innerHeight / 2) * TRAVEL,
  };
}

/** The width at which the sheet sits at the foot of the window: a phone. */
const PHONE = "(max-width: 639px)";

function subscribePhone(onChange: () => void): () => void {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Whether the window is phone-wide; false on the server. */
function usePhone(): boolean {
  return useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );
}

/**
 * The sheet anything is made or changed on: a modal dialog over the page with
 * its own title, then whatever it holds. It is built on the `Dialog` engine,
 * so focus is trapped while it is open and goes back to the opener when it
 * closes. It mounts inside the profile screen (`[data-instrument]`), so it
 * reads the screen's colours in light and dark. Escape, the × and a press
 * outside close it, unless it is `locked` while something saves.
 *
 * Lay the inside out with `Sheet.module.css`, exported as `sheet`:
 * `sheet.composer` on the form, `sheet.body` around the sections (use `Line`
 * from OfferingComposer for a section), `sheet.text` for a field, and
 * `sheet.foot` for the band of actions with `sheet.promise` as its note.
 *
 * For a non-modal panel opened in place under its row, use `Panel`.
 * On a phone it is held at the foot of the window and follows a finger: drag
 * it down and let go and it closes, the same as the ×.
 */
const FIRST_CONTROL =
  ":scope > :not([data-sheet-head]) :is(input, textarea, select, button, a[href], [tabindex]:not([tabindex='-1'])):not(:disabled)";

export function Sheet({
  title,
  hideTitle = false,
  width = "default",
  onClose,
  locked = false,
  instant = false,
  initialFocus,
  children,
}: {
  title: string;
  /**
   * The title names the sheet for screen readers only, because what it holds
   * opens with the same name as its own heading.
   */
  hideTitle?: boolean;
  /** default: 520 for a form; wide: 896 for what is read in rows and charts. */
  width?: "default" | "wide";
  onClose: () => void;
  /** Something is saving: the sheet stays until it finishes. */
  locked?: boolean;
  /**
   * Opened from the keyboard many times a day (⌘K): on a desktop it is there
   * at once and gone at once, with no travel, fade or stagger. A phone still
   * draws the drawer rising, because there a finger opened it.
   */
  instant?: boolean;
  /** What takes the cursor when it opens; the first control when unset. */
  initialFocus?: RefObject<HTMLElement | null> | undefined;
  children: ReactNode;
}) {
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null);
  // Only an attach is kept. A detach (React hiding the tree while the page
  // behind a pushed address re-suspends) setting null re-rendered the portal,
  // which re-attached, which detached again: on a phone, opening a role from
  // /jobs looped until React gave up (maximum update depth) and the page
  // broke.
  const holdAnchor = useCallback((node: HTMLSpanElement | null) => {
    if (node) {
      setAnchor(node);
    }
  }, []);
  const screen = anchor?.closest<HTMLElement>("[data-instrument]") ?? null;
  // Where it was opened from: the sheet grows out of that control, so it is
  // never a box that appears from nowhere.
  const [from] = useState(originOffset);
  // Closing is two steps: it leaves, then whoever opened it lets go of it.
  const [open, setOpen] = useState(true);
  const phone = usePhone();
  const Parts = phone ? Drawer : Dialog;
  // The × comes first in the sheet, so the default would land there: the
  // cursor goes to the first control of what the sheet holds instead. On a
  // touch screen nothing is focused, so no keyboard rises over the sheet.
  const popup = useRef<HTMLDivElement>(null);
  const firstControl = useCallback(
    (openType: string) =>
      openType === "touch"
        ? true
        : (popup.current?.querySelector<HTMLElement>(FIRST_CONTROL) ?? true),
    [],
  );
  return (
    <Parts.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && !locked) {
          setOpen(false);
        }
      }}
      onOpenChangeComplete={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      <span ref={holdAnchor} hidden />
      {screen ? (
        <Parts.Portal container={screen}>
          <Parts.Backdrop
            className={sheet["backdrop"]}
            data-instant={instant && !phone ? "" : undefined}
          />
          <Parts.Popup
            data-instant={instant && !phone ? "" : undefined}
            className={[
              sheet["modal"],
              phone ? sheet["held"] : null,
              width === "wide" ? sheet["wide"] : null,
            ]
              .filter(Boolean)
              .join(" ")}
            ref={popup}
            initialFocus={initialFocus ?? firstControl}
            style={
              {
                "--sheet-from-x": `${from.x}px`,
                "--sheet-from-y": `${from.y}px`,
              } as CSSProperties
            }
          >
            <div className={sheet["modalHead"]} data-sheet-head="">
              <Parts.Title
                className={hideTitle ? "sr-only" : sheet["modalTitle"]}
              >
                {title}
              </Parts.Title>
              <Parts.Close className={sheet["close"]} aria-label="Close">
                <Icon name="x" size={16} />
              </Parts.Close>
            </div>
            {children}
          </Parts.Popup>
        </Parts.Portal>
      ) : null}
    </Parts.Root>
  );
}

export { sheet };
