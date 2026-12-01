"use client";

import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete";
import type { ComponentProps } from "react";

import { fieldBase } from "./fieldShared";

import { cn } from "@/lib/utils";

/**
 * A text box that offers suggestions while someone types. The input keeps
 * focus; Base UI owns the combobox semantics, the highlighted option, the
 * arrow and Enter keys, Escape and outside-press dismissal. Features own what
 * the suggestions are and how they look.
 */
function AutocompleteRoot<ItemValue>(
  props: Omit<AutocompletePrimitive.Root.Props<ItemValue>, "items"> & {
    /** The suggestions, in the order the list shows them. */
    items?: readonly ItemValue[];
  },
) {
  return <AutocompletePrimitive.Root<ItemValue> {...props} />;
}

/** The text box, with the Input primitive's field treatment. */
function AutocompleteInput({
  className,
  ...props
}: Omit<ComponentProps<typeof AutocompletePrimitive.Input>, "className"> & {
  className?: string;
}) {
  return (
    <AutocompletePrimitive.Input
      data-slot="autocomplete-input"
      {...props}
      className={cn(fieldBase, className)}
    />
  );
}

type PositionerProps = ComponentProps<typeof AutocompletePrimitive.Positioner>;

interface AutocompleteContentProps extends ComponentProps<
  typeof AutocompletePrimitive.Popup
> {
  /** What the list lines up under. Defaults to the input. */
  anchor?: PositionerProps["anchor"];
  align?: PositionerProps["align"];
  collisionPadding?: PositionerProps["collisionPadding"];
  positionerClassName?: string;
  side?: PositionerProps["side"];
  sideOffset?: PositionerProps["sideOffset"];
}

/** The floating plate that holds the list, portalled and positioned. */
function AutocompleteContent({
  anchor,
  align = "start",
  collisionPadding = 8,
  positionerClassName,
  side = "bottom",
  sideOffset = 8,
  ...popupProps
}: AutocompleteContentProps) {
  return (
    <AutocompletePrimitive.Portal>
      <AutocompletePrimitive.Positioner
        className={cn("bp-system", positionerClassName)}
        data-slot="autocomplete-positioner"
        anchor={anchor}
        align={align}
        collisionPadding={collisionPadding}
        side={side}
        sideOffset={sideOffset}
      >
        <AutocompletePrimitive.Popup
          data-slot="autocomplete-popup"
          {...popupProps}
        />
      </AutocompletePrimitive.Positioner>
    </AutocompletePrimitive.Portal>
  );
}

function AutocompleteList(
  props: ComponentProps<typeof AutocompletePrimitive.List>,
) {
  return (
    <AutocompletePrimitive.List data-slot="autocomplete-list" {...props} />
  );
}

function AutocompleteGroup(
  props: ComponentProps<typeof AutocompletePrimitive.Group>,
) {
  return (
    <AutocompletePrimitive.Group data-slot="autocomplete-group" {...props} />
  );
}

function AutocompleteGroupLabel(
  props: ComponentProps<typeof AutocompletePrimitive.GroupLabel>,
) {
  return (
    <AutocompletePrimitive.GroupLabel
      data-slot="autocomplete-group-label"
      {...props}
    />
  );
}

/** One suggestion. `onClick` runs on a pointer press and on Enter. */
function AutocompleteItem(
  props: ComponentProps<typeof AutocompletePrimitive.Item>,
) {
  return (
    <AutocompletePrimitive.Item data-slot="autocomplete-item" {...props} />
  );
}

export const Autocomplete = {
  Root: AutocompleteRoot,
  Input: AutocompleteInput,
  Content: AutocompleteContent,
  List: AutocompleteList,
  Group: AutocompleteGroup,
  GroupLabel: AutocompleteGroupLabel,
  Item: AutocompleteItem,
} as const;

export type { AutocompleteContentProps };
