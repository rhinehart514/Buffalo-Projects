import {
  ADMIN_HEAD_ROW_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TD_CLASS,
  ADMIN_TH_CLASS,
  ADMIN_TR_CLASS,
  AdminStatus,
  AdminToolbar,
  IconAction,
  builderVisibilityLabel,
  builderVouchPolicy,
} from "../components/AdminAtoms";
import type { BuilderItem } from "../types";

import { Tag } from "@/components/ui/Tag";
import { Ban, KeyRound, LockKeyhole, Trash2 } from "@/icons";
import { cn } from "@/lib/utils";

interface UsersTabProps {
  builders: BuilderItem[];
  buildersLoading: boolean;
  buildersError?: string | null;
  onRetry?: () => void;
  onSuspendBuilder: (builder: BuilderItem) => void;
  onDeleteBuilder: (builder: BuilderItem) => void;
}

export function UsersTab({
  builders,
  buildersLoading,
  buildersError = null,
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
    return <AdminStatus kind="empty">No builder records yet.</AdminStatus>;
  }

  return (
    <div className="grid min-w-0 gap-2 font-sans">
      <AdminToolbar>{builders.length} builders</AdminToolbar>
      <div className="overflow-x-auto">
        <table className={cn(ADMIN_TABLE_CLASS, "min-w-max")}>
          <thead>
            <tr className={ADMIN_HEAD_ROW_CLASS}>
              <th className={ADMIN_TH_CLASS}>Handle</th>
              <th className={ADMIN_TH_CLASS}>Name</th>
              <th className={ADMIN_TH_CLASS}>Email</th>
              <th className={ADMIN_TH_CLASS}>Track</th>
              <th className={ADMIN_TH_CLASS}>Visibility</th>
              <th className={ADMIN_TH_CLASS}>Vouches</th>
              <th className={ADMIN_TH_CLASS}>Status</th>
              <th className={cn(ADMIN_TH_CLASS, "text-right")}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {builders.map((b) => (
              <tr key={b.uid} className={ADMIN_TR_CLASS}>
                <td className={ADMIN_TD_CLASS}>
                  <a
                    href={`/b/${b.handle}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-ink underline-offset-4 hover:underline"
                  >
                    {b.handle}
                  </a>
                </td>
                <td className={cn(ADMIN_TD_CLASS, "text-ink")}>{b.name}</td>
                <td className={cn(ADMIN_TD_CLASS, "text-ink-2")}>{b.email}</td>
                <td className={ADMIN_TD_CLASS}>{b.track}</td>
                <td className={cn(ADMIN_TD_CLASS, "text-ink-2")}>
                  <span className="inline-flex items-center gap-1.5">
                    <LockKeyhole size={13} strokeWidth={1.5} />
                    {builderVisibilityLabel(b)}
                  </span>
                </td>
                <td className={cn(ADMIN_TD_CLASS, "text-ink-2")}>
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound size={13} strokeWidth={1.5} />
                    {builderVouchPolicy(b)}
                  </span>
                </td>
                <td className={cn(ADMIN_TD_CLASS, "text-ink-2")}>
                  <Tag
                    tone={
                      b.status === "suspended" || b.status === "deleted"
                        ? "danger"
                        : b.status === "active"
                          ? "success"
                          : "muted"
                    }
                    size="sm"
                  >
                    {b.status ?? "active"}
                  </Tag>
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
