"use client";

import styles from "./Chrome.module.css";
import { ChromeMenu } from "./ChromeMenu";

import { Icon } from "@/components/ui/Icon";

export const LAYOUT_LABELS = {
  tracks: "Tracks",
  work: "Work",
  results: "Results",
} as const;

export type Layout = keyof typeof LAYOUT_LABELS;

/**
 * Display: how Projects is laid out (Tracks, Work, Results). One word at
 * rest; the three choices and the key that cycles them are in the menu.
 */
export function DisplayMenu({
  layout,
  onChange,
}: {
  layout: Layout;
  onChange: (next: Layout) => void;
}) {
  return (
    <ChromeMenu
      label="Display"
      heading={{ label: "Layout", hint: "b" }}
      placement="below"
      rows={(Object.keys(LAYOUT_LABELS) as Layout[]).map((value) => ({
        id: value,
        label: LAYOUT_LABELS[value],
        checked: layout === value,
        onSelect: () => onChange(value),
      }))}
      trigger={({ ref, open, menuId, toggle }) => (
        <button
          ref={ref}
          type="button"
          className={styles["display"]}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-keyshortcuts="b"
          title="Display (b)"
          onClick={toggle}
        >
          Display
          <span className={styles["displayNow"]}>{LAYOUT_LABELS[layout]}</span>
          <Icon name="chevronDown" size={14} />
        </button>
      )}
    />
  );
}
