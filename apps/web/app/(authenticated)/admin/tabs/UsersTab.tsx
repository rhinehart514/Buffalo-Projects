import {
  ADMIN_HEAD_ROW_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TD_CLASS,
  ADMIN_TH_CLASS,
  ADMIN_TR_CLASS,
  AdminStatus,
  AdminToolbar,
  IconAction,
  SkippedNote,
  adminFace,
  builderStatusWord,
  builderVisibilityLabel,
  builderVouchPolicy,
  isoOf,
  relativeTime,
} from "../components/AdminAtoms";
import type { BuilderItem } from "../types";

import { Face } from "@/components/ui/Face";
import { StatusWord } from "@/components/ui/StatusWord";
import { Ban, Trash2 } from "@/icons";
import { cn } from "@/lib/utils";

const BUILDER_RECORDS = ["builder record", "builder records"] as const;

interface UsersTabProps {
  builders: BuilderItem[];
  buildersLoading: boolean;
  buildersError?: string | null;
  buildersSkipped?: number;
  onRetry?: () => void;
  onSuspendBuilder: (builder: BuilderItem) => void;
  onDeleteBuilder: (builder: BuilderItem) => void;
}

export function UsersTab({
  builders,
  buildersLoading,
  buildersError = null,
  buildersSkipped = 0,
  onRetry,
  onSuspendBuilder,
  onDeleteBuilder,
}: UsersTabProps) {
  if (buildersLoading) {
    return <AdminStatus kind="loading">Loading builder records…</AdminStatus>;
  }
  if (buildersError) {
    return (
      <AdminStatus kind="error" onRetry={onRetry}>
        {buildersError}
      </AdminStatus>
    );
  }
  if (builders.length === 0) {
    return (
      <div className="grid gap-2">
        <AdminStatus kind="empty">No builder records yet.</AdminStatus>
        <SkippedNote count={buildersSkipped} what={BUILDER_RECORDS} />
      </div>
    );
  }

  const now = Date.now();
  const ordered = [...builders].sort(
    (left, right) =>
      Date.parse(isoOf(right.lastActiveAt) ?? "") -
        Date.parse(isoOf(left.lastActiveAt) ?? "") || 0,
  );
  const activeThisWeek = builders.filter(
    (builder) =>
      now - Date.parse(isoOf(builder.lastActiveAt) ?? "") < 7 * 86_400_000,
  ).length;

  return (
    <div className="grid min-w-0 gap-2 font-sans">
      <AdminToolbar>
        {builders.length} builders, {activeThisWeek} active in the last 7 days
      </AdminToolbar>
      <SkippedNote count={buildersSkipped} what={BUILDER_RECORDS} />
      <div className="overflow-x-auto">
        <table className={cn(ADMIN_TABLE_CLASS, "min-w-max")}>
          <thead>
            <tr className={ADMIN_HEAD_ROW_CLASS}>
              <th className={ADMIN_TH_CLASS}>Builder</th>
              <th className={ADMIN_TH_CLASS}>Email</th>
              <th className={ADMIN_TH_CLASS}>Last active</th>
              <th className={ADMIN_TH_CLASS}>Status</th>
              <th className={cn(ADMIN_TH_CLASS, "text-right")}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((b) => (
              <tr key={b.uid} className={ADMIN_TR_CLASS}>
                <td className={ADMIN_TD_CLASS}>
                  <a
                    href={`/b/${b.handle}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-2.5"
                  >
                    <Face person={adminFace(b.name, b)} size={28} />
                    <span className="grid max-w-80 min-w-0">
                      <span className="truncate font-medium text-ink group-hover:underline">
                        {b.name}
                      </span>
                      <span className="text-meta text-ink-3">
                        @{b.handle} · {builderVisibilityLabel(b)} ·{" "}
                        {builderVouchPolicy(b) === "Open"
                          ? "open to vouches"
                          : "vouches approved"}
                      </span>
                    </span>
                  </a>
                </td>
                <td
                  className={cn(ADMIN_TD_CLASS, "max-w-56 truncate text-ink-2")}
                >
                  {b.email}
                </td>
                <td className={cn(ADMIN_TD_CLASS, "text-ink-2 tabular-nums")}>
                  {relativeTime(isoOf(b.lastActiveAt), now) || "Never"}
                </td>
                <td className={ADMIN_TD_CLASS}>
                  <StatusWord status={builderStatusWord(b.status)}>
                    {b.status ?? "active"}
                  </StatusWord>
                </td>
                <td className={cn(ADMIN_TD_CLASS, "py-1")}>
                  <div className="flex items-center justify-end gap-1">
                    <IconAction
                      label={
                        b.status === "suspended"
                          ? `Reinstate ${b.name}`
                          : `Suspend ${b.name}`
                      }
                      onClick={() => onSuspendBuilder(b)}
                      icon={<Ban size={16} strokeWidth={1.5} />}
                      destructive
                    />
                    <IconAction
                      label={`Delete ${b.name}`}
                      onClick={() => onDeleteBuilder(b)}
                      icon={<Trash2 size={16} strokeWidth={1.5} />}
                      destructive
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
