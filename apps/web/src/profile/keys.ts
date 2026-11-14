// Page shortcuts and the control that has focus. A key belongs to that control
// first: Enter and Space activate a focused button, link or field, and while a
// field, a menu or a dialog has focus every other key is its own as well.

/** Controls whose own activation is Enter or Space. */
const ACTIVATES = [
  "a[href]",
  "button",
  "input",
  "select",
  "textarea",
  "summary",
  "[role=button]",
  "[role=checkbox]",
  "[role=switch]",
  "[role=link]",
  "[role=tab]",
  "[role=option]",
  "[role=menuitem]",
  "[role=menuitemradio]",
  "[role=menuitemcheckbox]",
].join(", ");

/** Where every key is typing. */
const TYPES = "input, select, textarea";

/** Where every key belongs to what is open. */
const HOLDS = "[role=dialog], [role=menu], [role=listbox], dialog";

export const SINGLE_KEYS_STORAGE = "bp.profile.singleKeys";
const SINGLE_KEYS_EVENT = "bp-single-keys";

/** Whether bare-key shortcuts are on. They are, until the person turns them off. */
export function singleKeysOn(): boolean {
  try {
    return window.localStorage.getItem(SINGLE_KEYS_STORAGE) !== "off";
  } catch {
    return true;
  }
}

/** Turn bare-key shortcuts on or off, and remember it. */
export function setSingleKeys(on: boolean): void {
  try {
    window.localStorage.setItem(SINGLE_KEYS_STORAGE, on ? "on" : "off");
  } catch {
    // Without storage the choice lasts until the page closes.
  }
  window.dispatchEvent(new Event(SINGLE_KEYS_EVENT));
}

/** Subscribe to the switch, for useSyncExternalStore. */
export function onSingleKeys(listener: () => void): () => void {
  window.addEventListener(SINGLE_KEYS_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(SINGLE_KEYS_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

/** What still works with bare-key shortcuts off: ? opens the list, arrows move, Escape closes. */
function movesOnly(key: string): boolean {
  return key === "?" || key === "Escape" || key.startsWith("Arrow");
}

/**
 * Whether a page-wide shortcut may act on this key press. Escape and ⌘K are
 * the caller's to handle before asking. With bare-key shortcuts turned off
 * (WCAG 2.1.4) only ? and the arrow keys get through.
 */
export function shortcutAllowed(event: KeyboardEvent): boolean {
  if (!singleKeysOn() && !movesOnly(event.key)) {
    return false;
  }
  if (
    event.defaultPrevented ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey
  ) {
    return false;
  }
  const target = event.target;
  if (!(target instanceof Element)) {
    return true;
  }
  if (
    target.closest(TYPES) ||
    (target instanceof HTMLElement && target.isContentEditable)
  ) {
    return false;
  }
  if (
    (event.key === "Enter" || event.key === " ") &&
    target.closest(ACTIVATES)
  ) {
    return false;
  }
  return !target.closest(HOLDS);
}
