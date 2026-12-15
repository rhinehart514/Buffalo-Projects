"use client";

import type { ReactNode, Ref } from "react";

import styles from "./CommandField.module.css";

import { Autocomplete } from "@/components/ui/Autocomplete";
import { Input } from "@/components/ui/Input";
import { Key } from "@/components/ui/Key";

/*
 * The signed-in page's one field for "find or do" (12/14): ⌘K and / reach it
 * (it carries `data-shell-bar`, so the shell hands it both), typed words map
 * to actions by the page's own fixed rules, and the first suggestion runs on
 * Enter. Plain words filter. Base UI's autocomplete owns the combobox: the
 * arrows move through suggestions, Escape closes them.
 */

export interface CommandSuggestion {
  readonly key: string;
  /** What it does: "Connect Stripe to RodentRadar rat index". */
  readonly label: string;
  /** A mark before it (BrandMark, an icon). */
  readonly mark?: ReactNode;
}

export function CommandField({
  value,
  onChange,
  suggestions,
  onRun,
  label,
  placeholder,
  inputRef,
}: {
  value: string;
  onChange: (value: string) => void;
  suggestions: readonly CommandSuggestion[];
  /** Run the suggestion at this index. */
  onRun: (index: number) => void;
  /** The field's accessible name. */
  label: string;
  placeholder: string;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <div className={styles["field"]}>
      <Autocomplete.Root
        items={suggestions}
        mode="none"
        autoHighlight="always"
        value={value}
        itemToStringValue={(item: CommandSuggestion) => item.label}
        onValueChange={(next, details) => {
          // Choosing a suggestion runs it; the words stay the page's to set.
          if (details.reason !== "item-press") {
            onChange(next);
          }
        }}
      >
        <Autocomplete.Input
          ref={inputRef}
          type="search"
          aria-label={label}
          placeholder={placeholder}
          render={<Input type="search" />}
          // The shell gives ⌘K and / to this field instead of its search.
          data-shell-bar=""
          spellCheck={false}
          onKeyDown={(event) => {
            // Escape closes the list (Base UI), clears the words and leaves.
            if (event.key === "Escape") {
              onChange("");
              event.currentTarget.blur();
            }
          }}
        />
        {value ? null : (
          <span className={styles["keys"]}>
            <Key>⌘K</Key>
          </span>
        )}
        <Autocomplete.Content
          align="end"
          sideOffset={4}
          className={styles["list"]}
        >
          <Autocomplete.List>
            {(item: CommandSuggestion) => (
              <Autocomplete.Item
                key={item.key}
                value={item}
                className={styles["option"]}
                onClick={() =>
                  onRun(suggestions.findIndex((s) => s.key === item.key))
                }
              >
                {item.mark ? (
                  <span className={styles["mark"]}>{item.mark}</span>
                ) : null}
                <span className={styles["words"]}>{item.label}</span>
                <span className={styles["enter"]}>
                  <Key>↵</Key>
                </span>
              </Autocomplete.Item>
            )}
          </Autocomplete.List>
        </Autocomplete.Content>
      </Autocomplete.Root>
    </div>
  );
}
