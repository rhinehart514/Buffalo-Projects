"use client";

import {
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

import sheet from "./Sheet.module.css";

import { Dialog } from "@/components/ui/Dialog";

/** The ×: the profile kit's 16 px "x" glyph at its medium stroke, drawn here so the pattern needs nothing from a feature. */
function CloseGlyph() {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M18 6 6 18" vectorEffect="non-scaling-stroke" />
      <path d="m6 6 12 12" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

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
 */
export function Sheet({
  title,
  onClose,
  locked = false,
  initialFocus,
  children,
}: {
  title: string;
  onClose: () => void;
  /** Something is saving: the sheet stays until it finishes. */
  locked?: boolean;
  /** What takes the cursor when it opens; the first control when unset. */
  initialFocus?: RefObject<HTMLElement | null> | undefined;
  children: ReactNode;
}) {
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null);
  const screen = anchor?.closest<HTMLElement>("[data-instrument]") ?? null;
  // Where it was opened from: the sheet grows out of that control, so it is
  // never a box that appears from nowhere.
  const [from] = useState(originOffset);
  // Closing is two steps: it leaves, then whoever opened it lets go of it.
  const [open, setOpen] = useState(true);
  return (
    <Dialog.Root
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
      <span ref={setAnchor} hidden />
      {screen ? (
        <Dialog.Portal container={screen}>
          <Dialog.Backdrop className={sheet["backdrop"]} />
          <Dialog.Popup
            className={sheet["modal"]}
            initialFocus={initialFocus}
            style={
              {
                "--sheet-from-x": `${from.x}px`,
                "--sheet-from-y": `${from.y}px`,
              } as CSSProperties
            }
          >
            <div className={sheet["modalHead"]}>
              <Dialog.Title className={sheet["modalTitle"]}>
                {title}
              </Dialog.Title>
              <Dialog.Close className={sheet["close"]} aria-label="Close">
                <CloseGlyph />
              </Dialog.Close>
            </div>
            {children}
          </Dialog.Popup>
        </Dialog.Portal>
      ) : null}
    </Dialog.Root>
  );
}

export { sheet };
