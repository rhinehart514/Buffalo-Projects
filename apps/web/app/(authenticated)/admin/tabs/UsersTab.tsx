import {
  IconAction,
  builderVisibilityLabel,
  builderVouchPolicy,
} from "../components/AdminAtoms";
import type { BuilderItem } from "../types";

import { Button } from "@/components/ui/Button";
import {
  Plate,
  PlateContent,
  PlateHeader,
  PlateTitle,
} from "@/components/ui/Plate";
import { Tag } from "@/components/ui/Tag";
import { Ban, KeyRound, LockKeyhole, Trash2, Users } from "@/icons";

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
  return (
    <div className="flex flex-col gap-6 font-sans">
      <Plate padding="md" radius="lg" aria-busy={buildersLoading}>
        <PlateHeader className="flex-row items-center justify-between">
          <PlateTitle>Builders</PlateTitle>
          <span className="text-meta text-ink-2">{builders.length} total</span>
        </PlateHeader>

        <PlateContent className="gap-0">
          {buildersLoading ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <p role="status" className="text-body text-ink-2">
                Loading builder records…
              </p>
            </div>
          ) : buildersError ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <p role="alert" className="text-body text-error-ink">
                {buildersError}
              </p>
              {onRetry ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={onRetry}
                >
                  Try again
                </Button>
              ) : null}
            </div>
          ) : builders.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <Users
                size={32}
                strokeWidth={1.5}
                className="text-ink-2"
                aria-hidden
              />
              <p className="text-body text-ink-2">No builder records yet.</p>
            </div>
          ) : (
            <div className="-mx-1 overflow-x-auto px-1">
              <table className="w-full min-w-max text-left text-body">
                <thead className="whitespace-nowrap">
                  <tr className="text-meta font-medium uppercase tracking-micro text-ink-2">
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
                      className="border-t border-line/60 transition-colors hover:bg-well/45"
                    >
                      <td className="py-3 pr-4">
                        <a
                          href={`/b/${b.handle}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bp-hover-link text-body font-medium text-ink-2 underline-offset-4"
                        >
                          {b.handle}
                        </a>
                      </td>
                      <td className="py-3 pr-4 text-body text-ink">{b.name}</td>
                      <td className="py-3 pr-4 text-body text-ink-2">
                        {b.email}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex rounded-full bg-well/45 px-2 py-1 text-meta font-medium text-ink-2">
                          {b.track}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-meta text-ink-2">
                        <span className="inline-flex items-center gap-1.5">
                          <LockKeyhole size={13} strokeWidth={1.5} />
                          {builderVisibilityLabel(b)}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-meta text-ink-2">
                        <span className="inline-flex items-center gap-1.5">
                          <KeyRound size={13} strokeWidth={1.5} />
                          {builderVouchPolicy(b)}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-meta text-ink-2">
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
                      <td className="py-3 pr-0">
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
          )}
        </PlateContent>
      </Plate>
    </div>
  );
}
