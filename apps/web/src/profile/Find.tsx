"use client";

import { AnimatePresence, m } from "motion/react";
import { useTransitionRouter } from "next-view-transitions";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";

import chrome from "./chrome/Chrome.module.css";
import {
  findGroups,
  flat,
  withRoles,
  type FindAction,
  type FindItem,
} from "./findModel";
import styles from "./Instrument.module.css";
import { useRoleSearch } from "./jobsFeed";
import { shortcutAllowed } from "./keys";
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
  const trigger = useRef<HTMLButtonElement>(null);
  // Closing with Escape from the trigger's own press returns focus to it.
  const refocusTrigger = useRef(false);
  const back = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  // What is yours comes from the page; Buffalo's open roles are read as you type.
  const roles = useRoleSearch(open ? query : "");
  const groups = useMemo(
    () => withRoles(findGroups(model, query, selection), roles),
    [model, query, selection, roles],
  );
  const items = useMemo(() => flat(groups), [groups]);
  const current = items[Math.min(at, items.length - 1)];

  // The field is drawn only while open; it takes focus as it arrives, and the
  // trigger takes it back when Escape closes it.
  useEffect(() => {
    if (open) {
      input.current?.focus();
      input.current?.select();
    } else if (refocusTrigger.current) {
      refocusTrigger.current = false;
      trigger.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      const slash =
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        shortcutAllowed(event);
      if (
        slash ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")
      ) {
        event.preventDefault();
        const from = document.activeElement;
        if (from instanceof HTMLElement && from !== input.current) {
          back.current = from === document.body ? null : from;
        }
        if (from === trigger.current) {
          back.current = null;
        }
        setOpen(true);
        input.current?.focus();
        input.current?.select();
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
    } else if (returnFocus) {
      refocusTrigger.current = true;
    } else {
      input.current?.blur();
    }
  }

  function choose(item: FindItem) {
    // Let go of focus first, so what opens (a panel, a page) takes it cleanly.
    back.current = null;
    close(false);
    if (item.href && item.external) {
      window.open(item.href, "_blank", "noopener,noreferrer");
    } else if (item.href) {
      router.push(item.href);
    } else if (item.action === "view-week") {
      showView("week");
    } else if (item.action === "view-projects") {
      showView("projects");
    } else if (item.action === "view-people") {
      showView("people");
    } else if (item.action === "view-jobs") {
      showView("jobs");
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
      {open ? (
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
            placeholder="Find a project, person, event or job"
            aria-label="Find a project, person or opportunity"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setAt(0);
            }}
            onBlur={() => close(false)}
            onKeyDown={onInputKey}
          />
          <Key on="sunk">esc</Key>
        </label>
      ) : (
        <button
          ref={trigger}
          type="button"
          className={`${styles["quiet"]} ${styles["newProject"]} ${chrome["hinted"]}`}
          style={{ "--hint-gap": "8px" } as CSSProperties}
          aria-haspopup="listbox"
          aria-keyshortcuts="Control+K Meta+K"
          title="Find (⌘K)"
          onClick={() => {
            back.current = null;
            setOpen(true);
          }}
        >
          <Icon name="search" weight="regular" />
          Find
          <span className={chrome["hint"]}>
            <Key>⌘K</Key>
          </span>
        </button>
      )}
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
              <p className={styles["findNone"]}>
                Nothing matches “{query}”.
                <span>
                  Try a project, a person, an event or a kind of work.
                </span>
              </p>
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
                      <span className={styles["findLabel"]} title={item.label}>
                        {item.label}
                      </span>
                      {item.hint ? (
                        <span className={styles["findHint"]} title={item.hint}>
                          {item.hint}
                        </span>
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
