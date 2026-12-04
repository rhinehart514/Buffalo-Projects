import { useMemo } from "react";

import {
  ADMIN_HEAD_ROW_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TD_CLASS,
  ADMIN_TH_CLASS,
  ADMIN_TR_CLASS,
  AdminSection,
  AdminStats,
  AdminStatus,
  SkippedNote,
  adminFace,
  builderStatusWord,
  builderVisibilityLabel,
  builderVouchPolicy,
} from "../components/AdminAtoms";
import type { BuilderItem } from "../types";

import { Face } from "@/components/ui/Face";
import { StatusWord } from "@/components/ui/StatusWord";
import { Eye, ShieldCheck, UserCheck, Users } from "@/icons";
import { cn } from "@/lib/utils";

interface AccessBoundariesTabProps {
  builders: BuilderItem[];
  buildersLoading: boolean;
  buildersError?: string | null;
  buildersSkipped?: number;
  onRetry?: () => void;
}

export function AccessBoundariesTab({
  builders,
  buildersLoading,
  buildersError = null,
  buildersSkipped = 0,
  onRetry,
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
      icon: <UserCheck size={16} strokeWidth={1.5} />,
      detail:
        "Can edit their account, profile, visibility, vouch policy, collaborator invites, integrations, and deletion flow.",
    },
    {
      title: "Collaborator",
      icon: <Users size={16} strokeWidth={1.5} />,
      detail:
        "Project-scoped access only. Collaborators do not receive account ownership or settings access.",
    },
    {
      title: "Public viewer",
      icon: <Eye size={16} strokeWidth={1.5} />,
      detail:
        "Can view published public or link-only projects according to the builder and project visibility settings.",
    },
    {
      title: "Admin operator",
      icon: <ShieldCheck size={16} strokeWidth={1.5} />,
      detail:
        "Can moderate builder and vouch records and inspect the logs exposed on this admin surface.",
    },
  ];

  return (
    <>
      <AdminStats
        stats={[
          ["Public", stats.publicProfiles],
          ["Link-only", stats.linkOnlyProfiles],
          ["Private", stats.privateProfiles],
          ["Open vouches", stats.openVouches],
        ]}
      />

      <AdminSection id="access-roles" title="Roles">
        <dl className="border-t border-line">
          {boundaryRows.map((row) => (
            <div
              key={row.title}
              className="grid gap-1 border-b border-line py-2 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-4"
            >
              <dt className="flex items-center gap-2 font-medium text-ink">
                <span className="text-ink-3">{row.icon}</span>
                {row.title}
              </dt>
              <dd className="text-ink-2">{row.detail}</dd>
            </div>
          ))}
        </dl>
      </AdminSection>

      <AdminSection
        id="access-builders"
        title="Builders"
        count={buildersLoading || buildersError ? undefined : builders.length}
        busy={buildersLoading}
      >
        <SkippedNote
          count={buildersLoading ? 0 : buildersSkipped}
          what={["builder record", "builder records"]}
        />
        {buildersLoading ? (
          <AdminStatus kind="loading">
            Loading builder access records…
          </AdminStatus>
        ) : buildersError ? (
          <AdminStatus kind="error" onRetry={onRetry}>
            {buildersError}
          </AdminStatus>
        ) : builders.length === 0 ? (
          <AdminStatus kind="empty">No builder access records yet.</AdminStatus>
        ) : (
          <div className="overflow-x-auto">
            <table className={cn(ADMIN_TABLE_CLASS, "min-w-max")}>
              <thead>
                <tr className={ADMIN_HEAD_ROW_CLASS}>
                  <th className={ADMIN_TH_CLASS}>Builder</th>
                  <th className={ADMIN_TH_CLASS}>Email</th>
                  <th className={ADMIN_TH_CLASS}>Visibility</th>
                  <th className={ADMIN_TH_CLASS}>Vouches</th>
                  <th className={ADMIN_TH_CLASS}>Work log</th>
                  <th className={ADMIN_TH_CLASS}>Status</th>
                </tr>
              </thead>
              <tbody>
                {builders.map((builder) => (
                  <tr key={builder.uid} className={ADMIN_TR_CLASS}>
                    <td className={ADMIN_TD_CLASS}>
                      <span className="flex items-center gap-2">
                        <Face person={adminFace(builder.name, builder)} />
                        <span className="font-medium text-ink">
                          @{builder.handle}
                        </span>
                      </span>
                    </td>
                    <td className={cn(ADMIN_TD_CLASS, "text-ink-2")}>
                      {builder.email}
                    </td>
                    <td className={cn(ADMIN_TD_CLASS, "text-ink-2")}>
                      {builderVisibilityLabel(builder)}
                    </td>
                    <td className={cn(ADMIN_TD_CLASS, "text-ink-2")}>
                      {builderVouchPolicy(builder)}
                    </td>
                    <td className={cn(ADMIN_TD_CLASS, "text-ink-2")}>
                      {builder.logVisible === false ? "Hidden" : "Visible"}
                    </td>
                    <td className={ADMIN_TD_CLASS}>
                      <StatusWord status={builderStatusWord(builder.status)}>
                        {builder.status ?? "active"}
                      </StatusWord>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminSection>
    </>
  );
}
