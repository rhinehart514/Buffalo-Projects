"use client";

import { SectionCard, SettingsRow } from "../components/SettingsAtoms";

import { Button } from "@/components/ui/Button";

interface DangerSectionProps {
  onDelete: () => void;
}

export function DangerSection({ onDelete }: DangerSectionProps) {
  return (
    <SectionCard id="danger" title="Danger zone" danger>
      <SettingsRow className="flex items-center justify-between gap-4 border-destructive/20 bg-destructive-muted/10">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-destructive">Delete account</p>
          <p className="mt-1 text-sm leading-6 text-foreground-secondary">
            Permanently delete your account and all data. This cannot be undone.
          </p>
        </div>
        <Button
          type="button"
          onClick={onDelete}
          variant="destructive"
          size="md"
          className="border border-destructive/30 bg-destructive/10 text-sm text-destructive hover:bg-destructive/20"
        >
          Delete account
        </Button>
      </SettingsRow>
    </SectionCard>
  );
}
