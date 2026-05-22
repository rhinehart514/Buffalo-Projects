import {
  Ban,
  KeyRound,
  LockKeyhole,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import {
  IconAction,
  builderVisibilityLabel,
  builderVouchPolicy,
} from "../components/AdminAtoms";
import type { BuilderItem } from "../types";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui-next";

interface UsersTabProps {
  builders: BuilderItem[];
  buildersLoading: boolean;
  onSuspendBuilder: (builder: BuilderItem) => void;
  onDeleteBuilder: (builder: BuilderItem) => void;
}

export function UsersTab({
  builders,
  buildersLoading,
  onSuspendBuilder,
  onDeleteBuilder,
}: UsersTabProps) {
  return (
    <div className="flex flex-col gap-6">
      {/* Builders table */}
      <Card variant="default" padding="md" radius="lg">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Builders</CardTitle>
          <span className="text-xs text-foreground-secondary">
            {builders.length} total
          </span>
        </CardHeader>

        <CardContent className="gap-0">
          {buildersLoading ? (
            <p className="py-8 text-center text-sm text-foreground-secondary">
              Loading...
            </p>
          ) : builders.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <Users
                size={32}
                strokeWidth={1.5}
                className="text-foreground-secondary"
                aria-hidden
              />
              <p className="text-sm text-foreground-secondary">No users yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead>
                  <tr className="text-[11px] font-bold uppercase tracking-[1px] text-foreground-secondary">
                    <th className="py-2 pr-4">Handle</th>
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Track</th>
                    <th className="py-2 pr-4">Visibility</th>
                    <th className="py-2 pr-4">Vouches</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-0 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {builders.map((b) => (
                    <tr
                      key={b.uid}
                      className="border-t border-border/60 transition-colors hover:bg-muted/45"
                    >
                      <td className="py-3 pr-4">
                        <a
                          href={`/b/${b.handle}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[13px] font-medium text-foreground-secondary underline-offset-4 hover:text-foreground hover:underline"
                        >
                          {b.handle}
                        </a>
                      </td>
                      <td className="py-3 pr-4 text-[13px] text-foreground">
                        {b.name}
                      </td>
                      <td className="py-3 pr-4 text-[13px] text-foreground-secondary">
                        {b.email}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex rounded-full bg-muted/45 px-2 py-0.5 text-[11px] font-medium text-foreground-secondary">
                          {b.track}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-[12px] text-foreground-secondary">
                        <span className="inline-flex items-center gap-1.5">
                          <LockKeyhole size={13} strokeWidth={1.5} />
                          {builderVisibilityLabel(b)}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-[12px] text-foreground-secondary">
                        <span className="inline-flex items-center gap-1.5">
                          <KeyRound size={13} strokeWidth={1.5} />
                          {builderVouchPolicy(b)}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-[12px] text-foreground-secondary">
                        {b.status ?? "active"}
                      </td>
                      <td className="py-3 pr-0">
                        <div className="flex items-center justify-end gap-1">
                          <IconAction
                            label={`Impersonate ${b.name}`}
                            onClick={() => toast("Impersonation not yet wired")}
                            icon={<UserCheck size={16} strokeWidth={1.5} />}
                          />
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
          )}
        </CardContent>
      </Card>
    </div>
  );
}
