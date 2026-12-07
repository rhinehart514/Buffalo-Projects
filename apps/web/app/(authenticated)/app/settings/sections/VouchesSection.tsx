"use client";

import { SectionCard, SettingsRow } from "../components/SettingsAtoms";

import { VouchesPanel } from "@/vouches/VouchesPanel";

/** Vouches people wrote for you, and the links still waiting, which you can turn off. */
export function VouchesSection() {
  return (
    <SectionCard id="vouches" title="Vouches">
      <SettingsRow>
        <VouchesPanel />
      </SettingsRow>
    </SectionCard>
  );
}
