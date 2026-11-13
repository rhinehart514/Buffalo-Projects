"use client";

import { AnimatePresence, m } from "motion/react";
import { useTransitionRouter } from "next-view-transitions";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

import { findGroups, flat, type FindAction, type FindItem } from "./findModel";
import styles from "./Instrument.module.css";
import { FLOAT, Icon, Key } from "./parts";
import type { TableModel } from "./tableModel";
import { showView } from "./view";

/**
 * ⌘K: find a project, a person or a call, or do one of a few things, from one
 * field. Arrow keys walk the list, Enter opens, Escape closes it and returns
 * focus to where ⌘K was pressed.
 */
export function Find({
  model,
  selection,
  onAction,
}: {
  model: TableModel;
  /** Something is selected: its link can be copied from here. */
  selection: boolean;
  /** An action the screen carries out itself (New project, Copy link). */
  onAction: (action: Extract<FindAction, "new-project" | "copy-links">) => void;
}) {
  const router = useTransitionRouter();
  const list = useId();
  const input = useRef<HTMLInputElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const groups = useMemo(
    () => findGroups(model, query, selection),
    [model, query, selection],
  );
  const items = useMemo(() => flat(groups), [groups]);
  const current = items[Math.min(at, items.length - 1)];

  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        const from = document.activeElement;
        if (from instanceof HTMLElement && from !== input.current) {
          back.current = from === document.body ? null : from;
        }
        input.current?.focus();
        input.current?.select();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function close(returnFocus: boolean) {
    setOpen(false);
    setQuery("");
    setAt(0);
    const to = back.current;
    back.current = null;
    if (returnFocus && to?.isConnected) {
      to.focus();
    } else {
      input.current?.blur();
    }
  }

  function choose(item: FindItem) {
    // Let go of focus first, so what opens (a panel, a page) takes it cleanly.
    back.current = null;
    close(false);
    if (item.href) {
      router.push(item.href);
    } else if (item.action === "view-projects") {
      showView("projects");
    } else if (item.action === "view-people") {
      showView("people");
    } else if (item.action === "view-calls") {
      showView("calls");
    } else if (item.action) {
      onAction(item.action);
    }
  }

  function onInputKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      // The screen's own Escape would also drop the selection.
      event.nativeEvent.stopPropagation();
      close(true);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setAt((now) => (now + step + items.length) % Math.max(items.length, 1));
    } else if (event.key === "Enter" && current && open) {
      event.preventDefault();
      choose(current);
    }
  }

  return (
    <>
      <label className={styles["search"]}>
        <Icon name="search" weight="regular" />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={list}
          aria-autocomplete="list"
          aria-activedescendant={
            open && current ? `${list}-${current.id}` : undefined
          }
          autoComplete="off"
          spellCheck={false}
          placeholder="Find a project, person or opportunity"
          aria-label="Find a project, person or opportunity"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setAt(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => close(false)}
          onKeyDown={onInputKey}
        />
        <Key on="sunk">⌘K</Key>
      </label>
      <AnimatePresence>
        {open ? (
          <m.div
            key="list"
            className={styles["findList"]}
            id={list}
            role="listbox"
            aria-label="Results"
            // Pressing a result must not take focus from the field first.
            onMouseDown={(event) => event.preventDefault()}
            {...FLOAT}
          >
            {groups.length === 0 ? (
              <p className={styles["findNone"]}>Nothing matches “{query}”.</p>
            ) : (
              groups.map((group) => (
                <div
                  key={group.kind}
                  role="group"
                  aria-label={group.label}
                  className={styles["findGroup"]}
                >
                  <span className={styles["label"]} aria-hidden>
                    {group.label}
                  </span>
                  {group.items.map((item) => (
                    <div
                      key={item.id}
                      id={`${list}-${item.id}`}
                      role="option"
                      aria-selected={item.id === current?.id}
                      className={styles["findItem"]}
                      tabIndex={-1}
                      onKeyDown={onInputKey}
                      onMouseMove={() => setAt(items.indexOf(item))}
                      onClick={() => choose(item)}
                    >
                      <span className={styles["findLabel"]}>{item.label}</span>
                      {item.hint ? (
                        <span className={styles["findHint"]}>{item.hint}</span>
                      ) : null}
                      {item.key ? <Key>{item.key}</Key> : null}
                    </div>
                  ))}
                </div>
              ))
            )}
          </m.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
