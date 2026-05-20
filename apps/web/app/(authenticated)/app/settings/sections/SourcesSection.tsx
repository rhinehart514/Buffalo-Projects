"use client";

import { Github, Link2 } from "lucide-react";

import { SectionCard, SettingsRow } from "../components/SettingsAtoms";

import { Button } from "@/components/ui-next";

export interface SourcesSectionProps {
  connectingGithub: boolean;
  onConnectGithub: () => void;
}

export function SourcesSection({
  connectingGithub,
  onConnectGithub,
}: SourcesSectionProps) {
  return (
    <SectionCard id="sources" title="Sources">
      <SettingsRow>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Github
                size={16}
                strokeWidth={1.7}
                className="text-foreground-secondary"
              />
              <p className="text-[14px] font-medium text-foreground">GitHub</p>
            </div>
            <p className="mt-1 text-[13px] text-foreground-secondary">
              Repo activity feeds project evidence when it is attached to a
              project workspace.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={connectingGithub}
            onClick={onConnectGithub}
          >
            {connectingGithub ? "Connecting..." : "Connect"}
          </Button>
        </div>
      </SettingsRow>

      <SettingsRow>
        <div className="flex items-start gap-3">
          <Link2
            size={16}
            strokeWidth={1.7}
            className="mt-1 text-foreground-secondary"
          />
          <div>
            <p className="text-[14px] font-medium text-foreground">
              Project links
            </p>
            <p className="mt-1 text-[13px] text-foreground-secondary">
              Live URLs, repos, screenshots, docs, and validation links are
              managed inside each project page.
            </p>
          </div>
        </div>
      </SettingsRow>
    </SectionCard>
  );
}
