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

/**
 * Whether a page-wide shortcut may act on this key press. Escape and ⌘K are
 * the caller's to handle before asking.
 */
export function shortcutAllowed(event: KeyboardEvent): boolean {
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
