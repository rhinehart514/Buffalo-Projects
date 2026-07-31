/**
 * Input - compact text fields aligned with the Composer surface.
 *
 * Focus rings are pure CSS (focus-visible) so they survive the error state
 * and respect prefers-reduced-motion without per-field JS animation.
 */

"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { m, AnimatePresence } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import type React from "react";
import { Children, forwardRef, isValidElement, useId } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

/** Shared field chrome — a resting frosted-glass shell (fill + hairline
 *  border + inset sheen via `.glass-surface`) and the SOFT glass focus
 *  (hairline brightens toward blue + soft outer glow, no hard offset ring)
 *  via `.glass-focus`. Both consume the Foundation utilities so the field
 *  inherits every scope override for free. */
const fieldBase = cn(
  "w-full rounded-input text-foreground text-[0.9375rem]",
  "placeholder:text-foreground-secondary/55",
  // Resting glass shell (supplies fill + hairline border + inset sheen).
  "glass-surface",
  "transition-[background-color,border-color,box-shadow] duration-150",
  "hover:border-border-hover",
  // The one focus law: SOFT glass focus, routed through `--ring`.
  "glass-focus",
);

/** Error state keeps a legible red treatment — the red border overrides the
 *  glass hairline at rest and the blue brighten on focus. */
const fieldError = cn(
  "border-destructive/55",
  "focus-visible:border-destructive/70",
);

const labelClass = "mb-2 block text-sm font-medium text-foreground";

function FieldMessage({
  id,
  error,
  helperText,
}: {
  id: string;
  error?: string;
  helperText?: string;
}) {
  const message = error || helperText;
  return (
    <AnimatePresence mode="wait">
      {message && (
        <m.p
          key={error ? "error" : "helper"}
          id={id}
          className={cn(
            "mt-1.5 text-xs",
            error ? "text-destructive" : "text-foreground-secondary",
          )}
          initial={{ opacity: 0, y: -2 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -2 }}
          transition={ANIMATIONS.enter.transition}
        >
          {message}
        </m.p>
      )}
    </AnimatePresence>
  );
}

interface InputProps extends ComponentPropsWithoutRef<"input"> {
  label?: string;
  helperText?: string;
  error?: string;
  invalid?: boolean;
  containerClassName?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      helperText,
      error,
      invalid,
      containerClassName,
      leftIcon,
      rightIcon,
      className,
      id,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const hasError = Boolean(error) || Boolean(invalid);
    const descriptionId = `${inputId}-description`;
    const hasMessage = Boolean(error || helperText);

    return (
      <div className={cn("w-full", containerClassName)}>
        {label && (
          <label htmlFor={inputId} className={labelClass}>
            {label}
          </label>
        )}

        <div className="relative">
          {/* Field renders first so absolutely-positioned icons can read its
              focus state via `peer-focus`. */}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={hasError || undefined}
            aria-describedby={hasMessage ? descriptionId : undefined}
            className={cn(
              "peer",
              fieldBase,
              // Explicit control-line height (§1: one control height, h-9).
              "h-9 px-4 py-0",
              hasError && fieldError,
              leftIcon && "pl-10",
              rightIcon && "pr-10",
              className,
            )}
            {...props}
          />

          {leftIcon && (
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground-secondary transition-colors peer-focus:text-foreground/80">
              {leftIcon}
            </div>
          )}

          {rightIcon && (
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-foreground-secondary transition-colors peer-focus:text-foreground/80">
              {rightIcon}
            </div>
          )}
        </div>

        <FieldMessage
          id={descriptionId}
          error={error}
          helperText={helperText}
        />
      </div>
    );
  },
);

Input.displayName = "Input";

interface TextareaProps extends ComponentPropsWithoutRef<"textarea"> {
  label?: string;
  helperText?: string;
  error?: string;
  invalid?: boolean;
  containerClassName?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      helperText,
      error,
      invalid,
      containerClassName,
      className,
      id,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const textareaId = id || generatedId;
    const hasError = Boolean(error) || Boolean(invalid);
    const descriptionId = `${textareaId}-description`;
    const hasMessage = Boolean(error || helperText);

    return (
      <div className={cn("w-full", containerClassName)}>
        {label && (
          <label htmlFor={textareaId} className={labelClass}>
            {label}
          </label>
        )}

        <textarea
          ref={ref}
          id={textareaId}
          aria-invalid={hasError || undefined}
          aria-describedby={hasMessage ? descriptionId : undefined}
          className={cn(
            fieldBase,
            "resize-none px-4 py-3",
            hasError && fieldError,
            className,
          )}
          {...props}
        />

        <FieldMessage
          id={descriptionId}
          error={error}
          helperText={helperText}
        />
      </div>
    );
  },
);

Textarea.displayName = "Textarea";

/**
 * Select — Base UI Select that styles its trigger like an `Input` (h-9,
 * chevron, glass shell, soft glass focus) and renders its open menu like
 * `DropdownMenu` (dark, hairline, item/check styling, Positioner + Popup).
 *
 * Drop-in for the previous native `<select>`: every consumer that passes
 * `<option>` children, a `value`, and `onChange={(e) => e.target.value}`
 * keeps working unchanged. Children are parsed into Base UI items, and the
 * change handler receives a synthesized `{ target: { value } }`-shaped event
 * so existing `e.target.value` reads still resolve. Base UI manages keyboard
 * navigation and a11y. The wrapper API (label / helperText / error / invalid
 * / containerClassName) is preserved.
 */

/** A parsed `<option>`: its display label and submitted value. */
interface ParsedOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

/** Flatten `<option>` (and `<optgroup>`) children into a flat option list. */
function parseOptions(children: ReactNode): ParsedOption[] {
  const out: ParsedOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) {
      return;
    }
    const el = child as React.ReactElement<{
      value?: string | number;
      disabled?: boolean;
      children?: ReactNode;
    }>;
    if (el.type === "option") {
      out.push({
        value: String(el.props.value ?? ""),
        label: el.props.children ?? String(el.props.value ?? ""),
        disabled: el.props.disabled,
      });
    } else if (el.type === "optgroup") {
      out.push(...parseOptions(el.props.children));
    }
  });
  return out;
}

/** A minimal synthetic event so `onChange={(e) => e.target.value}` survives. */
type SelectChangeEvent = { target: { value: string } };

interface SelectProps extends Omit<
  ComponentPropsWithoutRef<"select">,
  "onChange" | "value" | "defaultValue"
> {
  label?: string;
  helperText?: string;
  error?: string;
  invalid?: boolean;
  containerClassName?: string;
  value?: string;
  defaultValue?: string;
  /** Native-shaped change handler (`e.target.value`) for drop-in parity. */
  onChange?: (event: SelectChangeEvent) => void;
  placeholder?: string;
}

export const Select = forwardRef<HTMLDivElement, SelectProps>(
  (
    {
      label,
      helperText,
      error,
      invalid,
      containerClassName,
      className,
      id,
      children,
      value,
      defaultValue,
      onChange,
      disabled,
      required,
      name,
      placeholder,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      // Remaining native-<select> props are intentionally dropped: the
      // wrapper now renders a <div> + Base UI Select, not a <select>.
      ...rest
    },
    ref,
  ) => {
    void rest;
    const generatedId = useId();
    const selectId = id || generatedId;
    const hasError = Boolean(error) || Boolean(invalid);
    const descriptionId = `${selectId}-description`;
    const hasMessage = Boolean(error || helperText);

    const options = parseOptions(children);
    const labelFor = (val: string): ReactNode => {
      const match = options.find((opt) => opt.value === val);
      return match ? match.label : (placeholder ?? null);
    };

    return (
      <div ref={ref} className={cn("w-full", containerClassName)}>
        {label && (
          <label htmlFor={selectId} className={labelClass}>
            {label}
          </label>
        )}

        <SelectPrimitive.Root
          value={value}
          defaultValue={defaultValue}
          onValueChange={(next) =>
            onChange?.({ target: { value: String(next ?? "") } })
          }
          disabled={disabled}
          required={required}
          name={name}
          items={options.map((opt) => ({
            value: opt.value,
            label: opt.label,
          }))}
        >
          <SelectPrimitive.Trigger
            id={selectId}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-invalid={hasError || undefined}
            aria-describedby={hasMessage ? descriptionId : undefined}
            className={cn(
              // Style like an Input: h-9, resting glass shell, soft glass focus.
              "flex h-9 w-full items-center justify-between gap-2 rounded-input",
              "px-4 text-left text-[0.9375rem] text-foreground",
              "glass-surface",
              "transition-[background-color,border-color,box-shadow] duration-150",
              "hover:border-border-hover",
              "glass-focus",
              "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
              hasError && fieldError,
              className,
            )}
          >
            <SelectPrimitive.Value className="min-w-0 truncate">
              {(val: string | null) =>
                val == null || val === ""
                  ? (placeholder ?? null)
                  : labelFor(val)
              }
            </SelectPrimitive.Value>
            <SelectPrimitive.Icon className="shrink-0">
              <ChevronDown
                className="size-4 text-foreground-secondary"
                aria-hidden
              />
            </SelectPrimitive.Icon>
          </SelectPrimitive.Trigger>

          <SelectPrimitive.Portal>
            <SelectPrimitive.Positioner sideOffset={6} className="z-50">
              <SelectPrimitive.Popup
                className={cn(
                  // Match DropdownMenu: dark, hairline, padded, soft motion.
                  "max-h-[min(24rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto",
                  "rounded-dialog border border-border bg-card p-1.5 text-foreground shadow-sm",
                  "data-[starting-style]:animate-in data-[ending-style]:animate-out",
                  "data-[starting-style]:fade-in-0 data-[ending-style]:fade-out-0",
                  "data-[starting-style]:zoom-in-95 data-[ending-style]:zoom-out-95",
                )}
              >
                {options.map((opt) => (
                  <SelectPrimitive.Item
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                    className={cn(
                      "relative flex cursor-default select-none items-center gap-2 rounded-control py-2 pl-8 pr-3 text-[13px] outline-hidden transition-colors",
                      "data-[highlighted]:bg-muted/45",
                      "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
                    )}
                  >
                    <span className="absolute left-2 flex size-3.5 items-center justify-center">
                      <SelectPrimitive.ItemIndicator>
                        <Check aria-hidden className="size-4 text-success" />
                      </SelectPrimitive.ItemIndicator>
                    </span>
                    <SelectPrimitive.ItemText>
                      {opt.label}
                    </SelectPrimitive.ItemText>
                  </SelectPrimitive.Item>
                ))}
              </SelectPrimitive.Popup>
            </SelectPrimitive.Positioner>
          </SelectPrimitive.Portal>
        </SelectPrimitive.Root>

        <FieldMessage
          id={descriptionId}
          error={error}
          helperText={helperText}
        />
      </div>
    );
  },
);

Select.displayName = "Select";
