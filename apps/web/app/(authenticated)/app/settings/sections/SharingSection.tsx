"use client";

import { SectionCard, SettingsLine } from "../components/SettingsAtoms";

import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import {
  copyShareLink,
  turnOffShareLink,
  useSharing,
} from "@/profile/public/record/Share";

/**
 * Every project of yours with its link on, each with Copy and Turn off: the
 * same entry the project's chip and Share read. Nothing shared, one line
 * says so; no projects, nothing shows.
 */
export function SharingSection() {
  const { all, change } = useSharing();
  if (!all?.length) {
    return null;
  }
  const shared = all.filter((entry) => entry.link);
  return (
    <SectionCard id="sharing" title="Shared by link">
      {shared.length ? (
        shared.map((entry) => (
          <SettingsLine
            key={entry.projectId}
            name={entry.name}
            says="Anyone with its link can read it."
          >
            <span className="inline-flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => (entry.link ? copyShareLink(entry.link) : null)}
              >
                Copy
              </Button>
              <ConfirmButton
                label="Turn off"
                confirm="Turn off link"
                keep="Keep it"
                onConfirm={() => void turnOffShareLink(entry, change)}
              />
            </span>
          </SettingsLine>
        ))
      ) : (
        <SettingsLine
          name="Your projects"
          says="Only you see them. Share one from its page."
        />
      )}
    </SectionCard>
  );
}
