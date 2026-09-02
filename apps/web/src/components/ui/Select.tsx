"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { Children, forwardRef, isValidElement, useId } from "react";
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";

import { FieldMessage, fieldError, fieldLabel } from "./fieldShared";

import { Check, ChevronDown } from "@/icons";
import { cn } from "@/lib/utils";

interface ParsedOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

function parseOptions(children: ReactNode): ParsedOption[] {
  const options: ParsedOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) {
      return;
    }
    const option = child as ReactElement<{
      value?: string | number;
      disabled?: boolean;
      children?: ReactNode;
    }>;
    if (option.type === "option") {
      options.push({
        value: String(option.props.value ?? ""),
        label: option.props.children ?? String(option.props.value ?? ""),
        disabled: option.props.disabled,
      });
    } else if (option.type === "optgroup") {
      options.push(...parseOptions(option.props.children));
    }
  });
  return options;
}

type SelectChangeEvent = { target: { value: string } };

const anchoredPopupMotion =
  "origin-[var(--transform-origin)] transition-[opacity,transform,translate,scale] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[starting-style]:scale-[.985] data-[ending-style]:scale-[.985] data-[starting-style]:translate-y-0.5 data-[ending-style]:translate-y-0.5 data-[side=bottom]:data-[starting-style]:-translate-y-0.5 data-[side=bottom]:data-[ending-style]:-translate-y-0.5 data-[side=top]:data-[starting-style]:translate-y-0.5 data-[side=top]:data-[ending-style]:translate-y-0.5 data-[side=left]:data-[starting-style]:translate-x-0.5 data-[side=left]:data-[ending-style]:translate-x-0.5 data-[side=right]:data-[starting-style]:-translate-x-0.5 data-[side=right]:data-[ending-style]:-translate-x-0.5 data-[ending-style]:duration-[calc(var(--bp-motion-micro)_-_30ms)] data-[ending-style]:ease-[var(--bp-ease-exit)] data-[instant]:transition-none motion-reduce:transition-none";

export interface SelectProps extends Omit<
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

    return (
      <div ref={ref} className={cn("w-full", containerClassName)}>
        {label ? (
          <label
            data-slot="field-label"
            htmlFor={selectId}
            className={fieldLabel}
          >
            {label}
          </label>
        ) : null}

        <SelectPrimitive.Root
          value={value}
          defaultValue={defaultValue}
          onValueChange={(next) =>
            onChange?.({ target: { value: String(next ?? "") } })
          }
          disabled={disabled}
          required={required}
          name={name}
          items={options.map((option) => ({
            value: option.value,
            label: option.label,
          }))}
        >
          <SelectPrimitive.Trigger
            id={selectId}
            data-slot="select-trigger"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-invalid={hasError || undefined}
            aria-describedby={hasMessage ? descriptionId : undefined}
            className={cn(
              "flex h-11 w-full items-center justify-between gap-2 rounded-input sm:h-9 pointer-coarse:h-11",
              "border border-input bg-background px-4 text-left text-base text-foreground sm:text-[0.9375rem]",
              "transition-[background-color,border-color,box-shadow] duration-150 hover:border-border-hover",
              "focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
              "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
              hasError && fieldError,
              className,
            )}
          >
            <SelectPrimitive.Value className="min-w-0 truncate">
              {(selectedValue: string | null) => {
                if (selectedValue == null || selectedValue === "") {
                  return placeholder ?? null;
                }
                return (
                  options.find((option) => option.value === selectedValue)
                    ?.label ??
                  placeholder ??
                  null
                );
              }}
            </SelectPrimitive.Value>
            <SelectPrimitive.Icon className="shrink-0">
              <ChevronDown
                className="size-4 text-foreground-secondary"
                aria-hidden
              />
            </SelectPrimitive.Icon>
          </SelectPrimitive.Trigger>

          <SelectPrimitive.Portal>
            <SelectPrimitive.Positioner
              sideOffset={6}
              className="z-50 data-[instant]:transition-none"
            >
              <SelectPrimitive.Popup
                className={cn(
                  "max-h-[min(24rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto rounded-dialog border border-border bg-card p-1.5 text-foreground shadow-lg",
                  anchoredPopupMotion,
                )}
              >
                {options.map((option) => (
                  <SelectPrimitive.Item
                    key={option.value}
                    value={option.value}
                    disabled={option.disabled}
                    className="relative flex cursor-default select-none items-center gap-2 rounded-control py-2 pl-8 pr-3 text-[13px] outline-hidden transition-colors data-[highlighted]:bg-muted/45 data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
                  >
                    <span className="absolute left-2 flex size-3.5 items-center justify-center">
                      <SelectPrimitive.ItemIndicator>
                        <Check aria-hidden className="size-4 text-success" />
                      </SelectPrimitive.ItemIndicator>
                    </span>
                    <SelectPrimitive.ItemText>
                      {option.label}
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
