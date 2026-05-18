import type { Story } from "@ladle/react";
import { Eye, FileWarning, Inbox, Send, ShieldCheck } from "lucide-react";
import { useState } from "react";

import {
  Badge,
  Button,
  Composer,
  InspectionDrawer,
  Rail,
  RailItem,
  RailSection,
  WorkspaceRegion,
  WorkspaceShell,
} from ".";

export const CredibilityWorkspace: Story = () => {
  const [open, setOpen] = useState(false);

  const nav = (
    <nav aria-label="Workspace" className="space-y-1 text-sm">
      {["Capture", "Projects", "Sources", "Use", "Signals"].map((item) => (
        <button
          className="flex w-full items-center rounded-control px-3 py-2 text-left font-medium text-foreground-secondary transition-colors hover:bg-glass-fill hover:text-foreground aria-pressed:bg-primary-subtle aria-pressed:text-foreground"
          key={item}
          type="button"
          aria-pressed={item === "Projects"}
        >
          {item}
        </button>
      ))}
    </nav>
  );

  const rail = (
    <Rail
      title="Send readiness"
      description="Audience-aware proof, privacy, and next action."
      variant="ghost"
      padding="none"
      actions={
        <Badge variant="warning" appearance="light">
          2 gaps
        </Badge>
      }
    >
      <RailSection title="Trust">
        <RailItem
          icon={<ShieldCheck aria-hidden />}
          label="Repository"
          value="Verified"
          status="success"
          statusLabel="Ready"
        />
        <RailItem
          icon={<FileWarning aria-hidden />}
          label="Outcome metric"
          value="Missing"
          description="Needed before sending to a grant reviewer."
          status="warning"
          statusLabel="Trust gap"
        />
      </RailSection>
      <RailSection title="Next action">
        <Button className="w-full" size="sm" rightIcon={<Send aria-hidden />}>
          Draft send
        </Button>
      </RailSection>
    </Rail>
  );

  return (
    <>
      <WorkspaceShell nav={nav} rail={rail}>
        <WorkspaceRegion
          header={
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
                Project workspace
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-normal text-foreground">
                Campus Food Rescue
              </h2>
            </div>
          }
          composer={
            <Composer
              placeholder="Paste a repo, screenshot note, metric, or reviewer question..."
              onSubmit={() => undefined}
            />
          }
        >
          <div className="overflow-hidden rounded-panel border border-glass-border bg-surface-elevated">
            {[
              {
                icon: <ShieldCheck aria-hidden />,
                title: "Live demo",
                meta: "Public, fresh, supports the core claim",
                state: "Ready",
              },
              {
                icon: <Inbox aria-hidden />,
                title: "Volunteer signup data",
                meta: "Private source, can support outcome metric after approval",
                state: "Review",
              },
              {
                icon: <Eye aria-hidden />,
                title: "Mentor question",
                meta: "What changed after the pilot?",
                state: "Answer",
              },
            ].map((item) => (
              <button
                className="flex w-full items-center gap-3 border-b border-divider px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-glass-fill"
                key={item.title}
                type="button"
                onClick={() => setOpen(true)}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-background/60 text-foreground-secondary [&_svg]:size-4">
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {item.title}
                  </span>
                  <span className="block truncate text-xs text-foreground-secondary">
                    {item.meta}
                  </span>
                </span>
                <Badge variant="secondary" appearance="light" size="sm">
                  {item.state}
                </Badge>
              </button>
            ))}
          </div>
        </WorkspaceRegion>
      </WorkspaceShell>

      <InspectionDrawer
        open={open}
        onOpenChange={setOpen}
        title="Evidence inspection"
        description="Review provenance, visibility, contribution, and repair action without leaving the project."
      >
        <div className="space-y-3 text-sm text-foreground-secondary">
          <p>
            Source: public demo URL. Freshness: checked today. Reviewer value:
            confirms the project is inspectable.
          </p>
          <Button size="sm" rightIcon={<Send aria-hidden />}>
            Add to send kit
          </Button>
        </div>
      </InspectionDrawer>
    </>
  );
};
