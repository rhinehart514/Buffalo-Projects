"use client";

import { useState } from "react";

import { FixtureSection, Screen } from "./FixtureSection";

import { Autocomplete } from "@/components/ui/Autocomplete";
import { ConfirmButton } from "@/components/ui/ConfirmButton";

const organizations = [
  "Moog",
  "Rich Products",
  "Ingram Micro",
  "Buffalo Niagara Medical Campus",
  "Larkin Square Collective",
  "Elmwood Print Co.",
] as const;

function OrganizationSuggest({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return (
    <Autocomplete.Root
      items={organizations}
      value={value}
      onValueChange={setValue}
    >
      <Autocomplete.Input
        aria-label="Organization"
        placeholder="Organization"
      />
      <Autocomplete.Content>
        <Autocomplete.List>
          {(name: string) => (
            <Autocomplete.Item key={name} value={name}>
              {name}
            </Autocomplete.Item>
          )}
        </Autocomplete.List>
      </Autocomplete.Content>
    </Autocomplete.Root>
  );
}

function Entry() {
  const [removed, setRemoved] = useState(false);

  return (
    <Screen>
      <header>
        <p className="eyebrow-strong">Primitives</p>
        <h1 className="mt-2 text-3xl font-semibold">
          Suggestions and confirmation
        </h1>
      </header>

      <FixtureSection
        title="Autocomplete: empty, and typed"
        note="The list opens on focus or typing; the second box starts with text so it filters at once."
      >
        <div className="grid max-w-sm gap-6">
          <OrganizationSuggest initial="" />
          <OrganizationSuggest initial="Ri" />
        </div>
      </FixtureSection>

      <FixtureSection title="ConfirmButton: resting, regular size, busy">
        <div className="flex flex-wrap items-center gap-6">
          <ConfirmButton
            label="Remove project"
            confirm="Yes, remove it"
            onConfirm={() => setRemoved(true)}
          />
          <ConfirmButton
            size="regular"
            label="Delete account"
            confirm="Delete everything"
            keep="Keep my account"
            onConfirm={() => setRemoved(true)}
          />
          <ConfirmButton
            busy
            label="Remove project"
            confirm="Yes, remove it"
            onConfirm={() => setRemoved(true)}
          />
        </div>
        {removed ? (
          <p className="text-sm text-foreground-secondary">
            Confirmed. Nothing was removed; this is a fixture.
          </p>
        ) : null}
      </FixtureSection>
    </Screen>
  );
}

export default Entry;
