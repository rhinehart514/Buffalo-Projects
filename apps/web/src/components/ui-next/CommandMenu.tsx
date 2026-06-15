/**
 * CommandMenu — the ⌘K command palette and keyboard-first spine.
 *
 * Built on `cmdk` (Radix Dialog under the hood, so focus-trap, scroll-lock,
 * and Escape-to-close come for free). Two conceptual item kinds:
 *
 *   • "jump" — go somewhere (a project, page, setting). Carries `href` or a
 *     navigation `onSelect`.
 *   • "act"  — run an action (log work, send the record, connect a source).
 *     Carries an `onSelect` side-effect.
 *
 * The kind only colors the leading icon and is what an integrator filters on;
 * both render the same row shape with an optional `Kbd` hint on the right.
 *
 * This is a *flexible primitive*: it hardcodes no routes. The host passes
 * `groups` (or flat `items`) and an `onJump` navigator. A small preset lives
 * in /design to show the shape, not to ship app routes.
 *
 * Styling matches DropdownMenu — dark, hairline, rounded-dialog, calm motion.
 *
 * Motion: open/close realize the authored `enter`/`exit` intent — a calm
 * opacity fade, no scale bounce — but via Radix's CSS `data-[state]` classes
 * rather than the framer-motion intent tokens. cmdk's `CommandDialog` owns
 * mount/unmount through Radix Dialog, which drives transitions off
 * `data-[state=open|closed]`; the tokens in lib/animations.ts are
 * framer-motion Variants/Transition objects with no `data-[state]` hook, so
 * they can't be spread here without rebuilding the dialog around
 * AnimatePresence. Keeping it on CSS is also the STACK §4 preference (CSS/WAAPI
 * for open/close, Motion reserved for orchestration). The `fade-in/out` +
 * `motion-reduce:animate-none` below is the `enter`/`exit` intent in CSS form.
 */

"use client";

import {
  CommandRoot,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "cmdk";
import { Search } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { Kbd } from "./Kbd";

import { cn } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────────────
// Item model
// ─────────────────────────────────────────────────────────────────────

export type CommandItemKind = "jump" | "act";

export interface CommandMenuItem {
  /** Stable unique id (also used as the cmdk value when `value` is absent). */
  id: string;
  /** Row label. */
  label: string;
  /** "jump" → go to X · "act" → run an action. Defaults to "act". */
  kind?: CommandItemKind;
  /** Leading icon (Lucide element). */
  icon?: ReactNode;
  /** Keyboard hint shown on the right (string "⌘K" or ["N","I"]). */
  kbd?: string | readonly string[];
  /** A jump target. When set and `onSelect` is absent, `onJump(href)` fires. */
  href?: string;
  /** Side-effect to run on select. Receives the item. Return falsy keeps open. */
  onSelect?: (item: CommandMenuItem) => void | boolean | Promise<void>;
  /** Extra search terms beyond `label`. */
  keywords?: string[];
  disabled?: boolean;
  /** Override the cmdk match value (defaults to `id`). */
  value?: string;
}

export interface CommandMenuGroup {
  id: string;
  heading?: string;
  items: CommandMenuItem[];
}

export interface CommandMenuProps {
  /** Controlled open state. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** When uncontrolled, whether ⌘K / Ctrl+K toggles the palette. Default true. */
  enableShortcut?: boolean;
  /** Grouped items. Either `groups` or `items` (or both) may be supplied. */
  groups?: CommandMenuGroup[];
  /** Flat items (rendered ungrouped, after any `groups`). */
  items?: CommandMenuItem[];
  /** Navigator for "jump" rows that carry an `href`. */
  onJump?: (href: string) => void;
  placeholder?: string;
  /** Empty-state copy when a search matches nothing. */
  emptyMessage?: ReactNode;
  label?: string;
}

// ─────────────────────────────────────────────────────────────────────
// Row
// ─────────────────────────────────────────────────────────────────────

function CommandRow({
  item,
  onRun,
}: {
  item: CommandMenuItem;
  onRun: (item: CommandMenuItem) => void;
}) {
  return (
    <CommandItem
      value={item.value ?? item.id}
      keywords={[item.label, ...(item.keywords ?? [])]}
      disabled={item.disabled}
      onSelect={() => onRun(item)}
      className={cn(
        "relative flex cursor-default select-none items-center gap-2.5 rounded-control px-3 py-2 text-[13px] outline-hidden",
        "text-foreground transition-colors",
        "data-[selected=true]:bg-muted/45",
        "data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50",
      )}
    >
      {item.icon ? (
        <span
          className={cn(
            "flex size-4 shrink-0 items-center justify-center [&_svg]:size-4",
            // Jump rows lean neutral; act rows lean foreground. Blue stays
            // rationed — not used here for either kind.
            item.kind === "jump"
              ? "text-foreground-tertiary"
              : "text-foreground-secondary",
          )}
        >
          {item.icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.kbd ? <Kbd keys={item.kbd} /> : null}
    </CommandItem>
  );
}

// ─────────────────────────────────────────────────────────────────────
// CommandMenu
// ─────────────────────────────────────────────────────────────────────

export function CommandMenu({
  open: openProp,
  onOpenChange,
  enableShortcut = true,
  groups,
  items,
  onJump,
  placeholder = "Type a command or search…",
  emptyMessage = "No results.",
  label = "Command menu",
}: CommandMenuProps) {
  const isControlled = openProp !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const open = isControlled ? openProp : internalOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setInternalOpen(next);
      }
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  // ⌘K / Ctrl+K toggles the palette. Only bind when uncontrolled (or when
  // the host opts in via enableShortcut) so a controlled host stays in
  // charge of its own trigger.
  useEffect(() => {
    if (!enableShortcut) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [enableShortcut, open, setOpen]);

  const runItem = useCallback(
    (item: CommandMenuItem) => {
      // act path wins; jump path falls back to the navigator.
      if (item.onSelect) {
        const keepOpen = item.onSelect(item);
        if (keepOpen !== true) {
          setOpen(false);
        }
        return;
      }
      if (item.href) {
        onJump?.(item.href);
        setOpen(false);
        return;
      }
      setOpen(false);
    },
    [onJump, setOpen],
  );

  const flatItems = items ?? [];
  const hasGroups = (groups?.length ?? 0) > 0;

  const renderedGroups = useMemo(() => groups ?? [], [groups]);

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      label={label}
      loop
      // Radix Dialog overlay — calm fade, no scale.
      overlayClassName={cn(
        "fixed inset-0 z-50 bg-background/70 backdrop-blur-[2px]",
        "data-[state=open]:animate-in data-[state=open]:fade-in-0",
        "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
        "motion-reduce:animate-none",
      )}
      // Radix Dialog content — top-anchored palette card. Calm fade, no
      // zoom/scale bounce (matches the menu register; same animate utilities
      // DropdownMenu uses, which are the verified-wired ones in this repo).
      contentClassName={cn(
        "fixed left-1/2 top-[16vh] z-50 w-[min(92vw,560px)] -translate-x-1/2",
        "overflow-hidden rounded-dialog border border-border bg-card text-foreground shadow-sm",
        "data-[state=open]:animate-in data-[state=open]:fade-in-0",
        "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
        "motion-reduce:animate-none",
      )}
    >
      {/* Search row */}
      <div className="flex items-center gap-2.5 border-b border-border px-3.5">
        <Search
          className="size-4 shrink-0 text-foreground-tertiary"
          aria-hidden
        />
        <CommandInput
          placeholder={placeholder}
          className={cn(
            "h-11 w-full bg-transparent text-sm text-foreground outline-hidden",
            "placeholder:text-foreground-tertiary",
          )}
        />
      </div>

      <CommandList className="max-h-[min(60vh,380px)] overflow-y-auto overscroll-contain p-2">
        <CommandEmpty className="px-3 py-6 text-center text-[13px] text-foreground-secondary">
          {emptyMessage}
        </CommandEmpty>

        {renderedGroups.map((group, gi) => (
          <div key={group.id}>
            {gi > 0 ? (
              <CommandSeparator className="-mx-1 my-1.5 h-px bg-border" />
            ) : null}
            <CommandGroup
              heading={group.heading}
              className={cn(
                "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:pt-1.5",
                "[&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium",
                "[&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.08em]",
                "[&_[cmdk-group-heading]]:text-foreground-tertiary",
              )}
            >
              {group.items.map((item) => (
                <CommandRow key={item.id} item={item} onRun={runItem} />
              ))}
            </CommandGroup>
          </div>
        ))}

        {flatItems.length > 0 ? (
          <CommandGroup>
            {hasGroups ? (
              <CommandSeparator className="-mx-1 my-1.5 h-px bg-border" />
            ) : null}
            {flatItems.map((item) => (
              <CommandRow key={item.id} item={item} onRun={runItem} />
            ))}
          </CommandGroup>
        ) : null}
      </CommandList>
    </CommandDialog>
  );
}

// Re-export the raw cmdk root in case a host wants to compose its own surface.
export { CommandRoot };
