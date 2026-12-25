"use client";

import { FixtureSection, Screen } from "./FixtureSection";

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
const iconSizes = [12, 14, 16, 20] as const;
const keyGrounds = [undefined, "sunk", "dark", "darker", "blue"] as const;

function Marks() {
  return (
    <Screen>
      <header>
        <p className="eyebrow-strong">Primitives</p>
        <h1 className="mt-2 text-page font-medium">Marks and figures</h1>
      </header>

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

      <FixtureSection
        title="Icon: every drawn glyph, at Phosphor regular's weight"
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

      <FixtureSection title="Icon: sizes">
        <div className="flex flex-wrap items-center gap-4">
          {iconSizes.map((size) => (
            <Icon key={size} name="search" size={size} />
          ))}
        </div>
      </FixtureSection>
    </Screen>
  );
}

export default Marks;
