"use client";

import { SectionCard, SettingsRow } from "../components/SettingsAtoms";

import { Button } from "@/components/ui/Button";
import fi from "@/profile/Instrument.module.css";

interface DangerSectionProps {
  onDelete: () => void;
}

export function DangerSection({ onDelete }: DangerSectionProps) {
  return (
    <SectionCard id="danger" title="Delete account" danger>
      <SettingsRow className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className={`text-destructive ${fi["setName"]}`}>Delete account</p>
          <p className={`mt-1 text-foreground-secondary ${fi["setBody"]}`}>
            Deletes your account and everything in it. This can’t be undone.
          </p>
        </div>
        <Button
          type="button"
          onClick={onDelete}
          variant="destructive"
          size="md"
          className={fi["setAction"]}
        >
          Delete account
        </Button>
      </SettingsRow>
    </SectionCard>
  );
}
