"use client";

import { useState, type ReactNode, type RefObject } from "react";

import sheet from "./OfferingComposer.module.css";
import { Icon } from "./parts";

import { Dialog } from "@/components/ui/Dialog";

/**
 * The sheet anything is made or changed on: a dialog over the page with its
 * own title, then whatever it holds. It mounts inside the profile screen, so
 * it reads the screen's colours in light and dark. Escape, the × and a press
 * outside close it, unless it is `locked` while something saves.
 *
 * Lay the inside out with this file's classes, re-exported as `sheet`:
 * `sheet.composer` on the form, `sheet.body` around the sections (use `Line`
 * from OfferingComposer for a section), `sheet.text` for a field, and
 * `sheet.foot` for the band of actions with `sheet.promise` as its note.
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
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !locked) {
          onClose();
        }
      }}
    >
      <span ref={setAnchor} hidden />
      {screen ? (
        <Dialog.Portal container={screen}>
          <Dialog.Backdrop className={sheet["backdrop"]} />
          <Dialog.Popup className={sheet["modal"]} initialFocus={initialFocus}>
            <div className={sheet["modalHead"]}>
              <Dialog.Title className={sheet["modalTitle"]}>
                {title}
              </Dialog.Title>
              <Dialog.Close className={sheet["close"]} aria-label="Close">
                <Icon name="x" size={16} />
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
