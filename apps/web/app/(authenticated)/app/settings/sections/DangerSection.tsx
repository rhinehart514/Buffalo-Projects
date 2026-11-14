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
    <SectionCard id="danger" title="Delete account" danger>
      <SettingsLine
        name="Your account and everything in it is erased for good."
        says="There is no undo. You’ll type your handle to confirm."
      >
        <SettingsInlineAction tone="bad" onClick={onDelete}>
          Delete everything
        </SettingsInlineAction>
      </SettingsLine>
    </SectionCard>
  );
}
