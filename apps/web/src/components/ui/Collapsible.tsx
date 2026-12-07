"use client";

import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";
import type { ComponentProps } from "react";

/**
 * Collapsible - one region that opens and closes in place from its trigger.
 * Base UI owns the state, the trigger's aria-expanded and the panel's
 * `--collapsible-panel-height`; callers style through their own classes.
 * Use `hiddenUntilFound` on the panel so the browser's find can open it.
 */

function Root(props: ComponentProps<typeof CollapsiblePrimitive.Root>) {
  return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />;
}

function Trigger(props: ComponentProps<typeof CollapsiblePrimitive.Trigger>) {
  return (
    <CollapsiblePrimitive.Trigger data-slot="collapsible-trigger" {...props} />
  );
}

function Panel(props: ComponentProps<typeof CollapsiblePrimitive.Panel>) {
  return (
    <CollapsiblePrimitive.Panel data-slot="collapsible-panel" {...props} />
  );
}

export const Collapsible = { Root, Trigger, Panel };
