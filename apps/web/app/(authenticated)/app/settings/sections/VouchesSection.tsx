"use client";

import { SectionCard } from "../components/SettingsAtoms";

import { VouchesPanel } from "@/vouches/VouchesPanel";

/** Vouches people wrote for you, and the links still waiting, which you can turn off. */
export function VouchesSection() {
  return (
    <SectionCard id="vouches" title="What others said">
      <VouchesPanel />
    </SectionCard>
  );
}
