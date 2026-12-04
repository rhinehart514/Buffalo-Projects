"use client";

import {
  SectionCard,
  SettingsInlineAction,
  SettingsLine,
} from "../components/SettingsAtoms";

interface DangerSectionProps {
  onDelete: () => void;
}

export function DangerSection({ onDelete }: DangerSectionProps) {
  return (
    <SectionCard id="danger" title="Delete account">
      <SettingsLine
        name="Your account"
        says="Erased for good, with everything in it. You’ll type your handle to confirm."
      >
        <SettingsInlineAction onClick={onDelete}>
          Delete everything
        </SettingsInlineAction>
      </SettingsLine>
    </SectionCard>
  );
}
