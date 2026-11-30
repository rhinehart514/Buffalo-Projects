"use client";

import { useState } from "react";

import { FixtureSection, Screen } from "./FixtureSection";

import { Button } from "@/components/ui/Button";
import { Check } from "@/components/ui/Check";
import { Count } from "@/components/ui/Count";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Key } from "@/components/ui/Key";

const icons: readonly IconName[] = [
  "search",
  "plus",
  "check",
  "minus",
  "lock",
  "chevronDown",
  "chevronRight",
  "chevronLeft",
  "external",
  "eyeOff",
  "link",
  "x",
  "calendar",
  "team",
];
const iconSizes = [12, 14, 16, 18, 20] as const;
const keyGrounds = [undefined, "sunk", "dark", "darker", "blue"] as const;

function Marks() {
  const [openRoles, setOpenRoles] = useState(1284);

  return (
    <Screen>
      <header>
        <p className="eyebrow-strong">Primitives</p>
        <h1 className="mt-2 text-page font-medium">Marks and figures</h1>
      </header>

      <FixtureSection title="Check: off, on, some">
        <div className="flex items-center gap-6">
          {(["off", "on", "some"] as const).map((state) => (
            <span key={state} className="flex items-center gap-2 text-body">
              <Check state={state} />
              {state}
            </span>
          ))}
        </div>
      </FixtureSection>

      <FixtureSection title="Key: each ground it can sit on">
        <div className="flex flex-wrap items-center gap-4">
          {keyGrounds.map((on) => (
            <span
              key={on ?? "default"}
              className="flex items-center gap-2 text-body"
            >
              <Key on={on}>Esc</Key>
              {on ?? "default"}
            </span>
          ))}
          <Key>⌘K</Key>
        </div>
      </FixtureSection>

      <FixtureSection title="Count: counts up, then steps to a new figure">
        <div className="flex items-center gap-4 text-title font-medium">
          <span>
            <Count to={openRoles} /> open roles
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setOpenRoles((current) => current + 37)}
          >
            Add 37
          </Button>
        </div>
      </FixtureSection>

      <FixtureSection
        title="Icon: every drawn glyph, medium weight"
        note="send, out and forward are stroked by the chat surface around them, so they have no bare look and are left out."
      >
        <div className="flex flex-wrap items-center gap-4">
          {icons.map((name) => (
            <span key={name} className="flex items-center gap-2 text-body">
              <Icon name={name} />
              {name}
            </span>
          ))}
        </div>
      </FixtureSection>

      <FixtureSection title="Icon: sizes, and regular weight">
        <div className="flex flex-wrap items-center gap-4">
          {iconSizes.map((size) => (
            <Icon key={size} name="search" size={size} />
          ))}
          <Icon name="search" weight="regular" />
        </div>
      </FixtureSection>
    </Screen>
  );
}

export default Marks;
