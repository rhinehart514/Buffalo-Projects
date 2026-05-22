import { Eye, ShieldCheck, UserCheck, Users } from "lucide-react";
import { useMemo } from "react";

import {
  ADMIN_MUTED_TAG_CLASS,
  ADMIN_PANEL_CLASS,
  ADMIN_ROW_CLASS,
  CountTile,
  builderVisibilityLabel,
  builderVouchPolicy,
} from "../components/AdminAtoms";
import type { BuilderItem } from "../types";

import { Chip } from "@/components/ui-next";
import { cn } from "@/lib/utils";

interface AccessBoundariesTabProps {
  builders: BuilderItem[];
  buildersLoading: boolean;
}

export function AccessBoundariesTab({
  builders,
  buildersLoading,
}: AccessBoundariesTabProps) {
  const stats = useMemo(
    () => ({
      publicProfiles: builders.filter((b) => b.privacy === "public").length,
      linkOnlyProfiles: builders.filter((b) => b.privacy === "link").length,
      privateProfiles: builders.filter(
        (b) =>
          !b.privacy || b.privacy === "private" || b.privacy === "encrypted",
      ).length,
      openVouches: builders.filter((b) => b.openTo?.includes("feedback"))
        .length,
    }),
    [builders],
  );

  const boundaryRows = [
    {
      title: "Owner",
      icon: <UserCheck size={18} strokeWidth={1.5} />,
      detail:
        "Can edit their account, profile, visibility, vouch policy, collaborator invites, integrations, and deletion flow.",
    },
    {
      title: "Collaborator",
      icon: <Users size={18} strokeWidth={1.5} />,
      detail:
        "Project-scoped access only. Collaborators do not receive account ownership or settings access.",
    },
    {
      title: "Public viewer",
      icon: <Eye size={18} strokeWidth={1.5} />,
      detail:
        "Can view published public or link-only projects according to the builder and project visibility settings.",
    },
    {
      title: "Admin operator",
      icon: <ShieldCheck size={18} strokeWidth={1.5} />,
      detail:
        "Can review applications, moderate builders and vouches, inspect logs, and run operational jobs from this admin surface.",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <CountTile label="Public" value={stats.publicProfiles} tone="success" />
        <CountTile
          label="Link-only"
          value={stats.linkOnlyProfiles}
          tone="warning"
        />
        <CountTile
          label="Private"
          value={stats.privateProfiles}
          tone="destructive"
        />
        <CountTile
          label="Open vouches"
          value={stats.openVouches}
          tone="success"
        />
      </div>

      <section className={ADMIN_PANEL_CLASS}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Access boundaries
          </h2>
          <span className="text-xs text-foreground-secondary">
            Explicit role limits
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {boundaryRows.map((row) => (
            <div key={row.title} className={cn(ADMIN_ROW_CLASS, "p-4")}>
              <div className="flex items-center gap-2 text-foreground">
                <span className="text-foreground-secondary">{row.icon}</span>
                <h3 className="text-sm font-semibold">{row.title}</h3>
              </div>
              <p className="mt-2 text-sm leading-6 text-foreground-secondary">
                {row.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className={ADMIN_PANEL_CLASS}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Builder access states
          </h2>
          <span className="text-xs text-foreground-secondary">
            {buildersLoading ? "Loading..." : `${builders.length} builders`}
          </span>
        </div>
        {buildersLoading ? (
          <p className="py-8 text-center text-sm text-foreground-secondary">
            Loading...
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {builders.map((builder) => (
              <div key={builder.uid} className={ADMIN_ROW_CLASS}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      @{builder.handle}
                    </p>
                    <p className="mt-0.5 text-xs text-foreground-secondary">
                      {builder.email}
                    </p>
                  </div>
                  <Chip variant="default" size="sm" animated={false}>
                    {builder.status ?? "active"}
                  </Chip>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-foreground-secondary">
                  <span className={ADMIN_MUTED_TAG_CLASS}>
                    {builderVisibilityLabel(builder)}
                  </span>
                  <span className={ADMIN_MUTED_TAG_CLASS}>
                    Vouches: {builderVouchPolicy(builder)}
                  </span>
                  <span className={ADMIN_MUTED_TAG_CLASS}>
                    Work log{" "}
                    {builder.logVisible === false ? "hidden" : "visible"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
