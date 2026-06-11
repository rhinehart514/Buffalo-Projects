"use client";

/**
 * /design — live interaction-state demos.
 *
 * States are documented by the real components, not by static swatches
 * pretending to hover: what this section does IS the specification. Tab
 * through the controls to see the brand-blue focus ring — the quiet
 * system affordance blue is allowed to carry.
 */

import { useState } from "react";

import {
  AnchoredPopover,
  Badge,
  Button,
  Input,
  Switch,
} from "@/components/ui-next";

export function InteractionStateDemos() {
  const [switchOn, setSwitchOn] = useState(false);
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <p className="eyebrow-strong">Buttons</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Primary</Button>
          <Button size="sm" variant="secondary">
            Secondary
          </Button>
          <Button size="sm" variant="ghost">
            Ghost
          </Button>
          <Button size="sm" disabled>
            Disabled
          </Button>
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Primary actions are neutral ink — near-white on dark, never blue.
          Hover and press states shift within the neutral ramp; disabled recedes
          without changing hue.
        </p>
      </div>

      <div className="space-y-3">
        <p className="eyebrow-strong">Focus</p>
        <div className="flex max-w-md flex-wrap items-center gap-3">
          <Input placeholder="Tab into this field" aria-label="Focus demo" />
          <Switch
            checked={switchOn}
            onChange={setSwitchOn}
            label="Live state"
          />
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Keyboard focus is one of the few places brand blue appears as system
          affordance: a single 2px ring, no glow, no offset shadow. Tab through
          the controls above to see it.
        </p>
      </div>

      <div className="space-y-3">
        <p className="eyebrow-strong">Inspect on demand</p>
        <div className="flex items-center gap-3">
          <AnchoredPopover
            id="design-popover-demo"
            trigger={
              <Badge variant="secondary" appearance="ghost" size="lg">
                +3 more
              </Badge>
            }
            triggerAriaLabel="Show popover demo"
          >
            <div className="flex max-w-[260px] flex-wrap gap-2">
              <Badge variant="secondary" appearance="light" size="lg">
                typescript
              </Badge>
              <Badge variant="secondary" appearance="light" size="lg">
                firebase
              </Badge>
              <Badge variant="secondary" appearance="light" size="lg">
                hardware
              </Badge>
            </div>
          </AnchoredPopover>
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          AnchoredPopover is a top-layer panel the browser positions and
          dismisses — native popover semantics plus CSS anchor positioning, no
          JavaScript measurement. Overflow counts, field annotations, and cell
          details use it; menus with selection state stay on DropdownMenu.
        </p>
      </div>
    </div>
  );
}
