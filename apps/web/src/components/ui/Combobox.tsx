"use client";

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { forwardRef, useId } from "react";

import { FieldMessage, fieldError, fieldLabel } from "./fieldShared";
import { Icon } from "./Icon";

import { cn } from "@/lib/utils";

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface ComboboxProps {
  options: readonly ComboboxOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  label?: string;
  placeholder?: string;
  helperText?: string;
  error?: string;
  invalid?: boolean;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  className?: string;
  containerClassName?: string;
  emptyMessage?: string;
}

export const Combobox = forwardRef<HTMLInputElement, ComboboxProps>(
  (
    {
      options,
      value,
      onValueChange,
      label,
      placeholder = "Search options",
      helperText,
      error,
      invalid,
      disabled,
      required,
      name,
      id,
      className,
      containerClassName,
      emptyMessage = "No options found.",
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const descriptionId = `${inputId}-description`;
    const hasError = Boolean(error) || Boolean(invalid);
    const hasMessage = Boolean(error || helperText);
    const selected = options.find((option) => option.value === value) ?? null;

    return (
      <div className={cn("w-full", containerClassName)}>
        {label ? (
          <label
            data-slot="field-label"
            htmlFor={inputId}
            className={fieldLabel}
          >
            {label}
          </label>
        ) : null}

        <ComboboxPrimitive.Root<ComboboxOption>
          items={[...options]}
          value={selected}
          onValueChange={(next) => onValueChange?.(next?.value ?? "")}
          isItemEqualToValue={(option, selectedOption) =>
            option.value === selectedOption.value
          }
          disabled={disabled}
          required={required}
          name={name}
          autoHighlight
        >
          <ComboboxPrimitive.InputGroup
            className={cn(
              "flex h-11 w-full items-center rounded-input border border-input bg-background sm:h-9 pointer-coarse:h-11",
              "transition-[background-color,border-color] duration-150 hover:border-border-hover",
              "focus-within:border-foreground-secondary focus-within:ring-1 focus-within:ring-foreground/20",
              "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
              hasError && fieldError,
              className,
            )}
          >
            <Icon
              name="search"
              className="ml-3 size-4 text-foreground-secondary"
            />
            <ComboboxPrimitive.Input
              ref={ref}
              id={inputId}
              placeholder={placeholder}
              disabled={disabled}
              aria-invalid={hasError || undefined}
              aria-describedby={hasMessage ? descriptionId : undefined}
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-[0.9375rem] text-foreground outline-none placeholder:text-foreground-secondary/55"
            />
            <ComboboxPrimitive.Trigger
              aria-label="Open options"
              className="focus-blue mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded-control text-foreground-secondary hover:bg-muted hover:text-foreground"
            >
              <Icon name="chevron-down" className="size-4" />
            </ComboboxPrimitive.Trigger>
          </ComboboxPrimitive.InputGroup>

          <ComboboxPrimitive.Portal>
            <ComboboxPrimitive.Positioner
              sideOffset={6}
              align="start"
              className="z-50"
            >
              <ComboboxPrimitive.Popup className="max-h-[min(24rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto rounded-dialog border border-border bg-card p-1.5 text-foreground shadow-sm data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 motion-reduce:transition-none">
                <ComboboxPrimitive.Empty className="px-3 py-5 text-center text-xs text-foreground-secondary">
                  {emptyMessage}
                </ComboboxPrimitive.Empty>
                <ComboboxPrimitive.List>
                  {(option: ComboboxOption) => (
                    <ComboboxPrimitive.Item
                      key={option.value}
                      value={option}
                      disabled={option.disabled}
                      className="relative grid cursor-default grid-cols-[1rem_minmax(0,1fr)] gap-x-2 rounded-control px-2 py-2 text-[13px] outline-hidden data-[highlighted]:bg-muted/55 data-[disabled]:pointer-events-none data-[disabled]:opacity-40"
                    >
                      <ComboboxPrimitive.ItemIndicator className="row-span-2 mt-0.5 text-success">
                        <Icon name="check" className="size-4" />
                      </ComboboxPrimitive.ItemIndicator>
                      <span className="truncate">{option.label}</span>
                      {option.description ? (
                        <span className="truncate text-[11px] text-foreground-secondary">
                          {option.description}
                        </span>
                      ) : null}
                    </ComboboxPrimitive.Item>
                  )}
                </ComboboxPrimitive.List>
              </ComboboxPrimitive.Popup>
            </ComboboxPrimitive.Positioner>
          </ComboboxPrimitive.Portal>
        </ComboboxPrimitive.Root>

        <FieldMessage
          id={descriptionId}
          error={error}
          helperText={helperText}
        />
      </div>
    );
  },
);
Combobox.displayName = "Combobox";
