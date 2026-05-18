import type { Application } from "../types";

import { Badge, Button } from "@/components/ui-next";

interface ApplicationCardProps {
  app: Application;
  onDecision: (id: string, decision: "accepted" | "rejected") => void;
}

export function ApplicationCard({ app, onDecision }: ApplicationCardProps) {
  const diagScore = [
    app.diagnostics.hasIdea,
    app.diagnostics.talkedToUsers,
    app.diagnostics.hasProduct,
    app.diagnostics.hasRealUsers,
  ].filter(Boolean).length;

  return (
    <article className="rounded-panel border border-glass-border bg-background px-4 py-3">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              {app.name}
            </h3>
            <Badge
              variant={
                app.status === "accepted"
                  ? "success"
                  : app.status === "rejected"
                    ? "destructive"
                    : "warning"
              }
              appearance="light"
              size="sm"
            >
              {app.status}
            </Badge>
            {app.status === "accepted" && app.inviteStatus ? (
              <Badge
                variant={app.inviteStatus === "claimed" ? "success" : "info"}
                appearance="light"
                size="sm"
              >
                {app.inviteStatus === "claimed" ? "Joined" : "Invite sent"}
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-foreground-secondary">
            {app.email} / {app.school || "no school"} / {app.track}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" appearance="light" size="sm">
            Diagnostic {diagScore}/4
          </Badge>
          {app.status === "pending" ? (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onDecision(app.id, "accepted")}
              >
                Accept
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => onDecision(app.id, "rejected")}
              >
                Reject
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(220px,0.55fr)]">
        <div className="space-y-3">
          {app.track === "builder" && app.whatToBuild && (
            <div>
              <p className="text-xs uppercase tracking-[0.15em] text-foreground-secondary">
                wants to build
              </p>
              <p className="mt-1 text-sm text-foreground-secondary">
                {app.whatToBuild}
              </p>
            </div>
          )}
          {app.track === "operator" && app.startupStatus && (
            <div>
              <p className="text-xs uppercase tracking-[0.15em] text-foreground-secondary">
                startup status
              </p>
              <p className="mt-1 text-sm text-foreground-secondary">
                {app.startupStatus}
              </p>
            </div>
          )}
          <div>
            <p className="text-xs uppercase tracking-[0.15em] text-foreground-secondary">
              why buffalo projects
            </p>
            <p className="mt-1 text-sm text-foreground-secondary">
              {app.whyBuffaloProjects}
            </p>
          </div>
        </div>

        <aside className="rounded-panel border border-glass-border bg-surface-elevated p-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground-secondary">
            Audit context
          </p>
          <p className="mt-2 text-xs leading-5 text-foreground-secondary">
            Accept sends invite access. Reject routes through confirmation and
            remains visible in the rejected filter.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-foreground-secondary">
            <span>Idea: {app.diagnostics.hasIdea ? "yes" : "no"}</span>
            <span>Users: {app.diagnostics.talkedToUsers ? "yes" : "no"}</span>
            <span>Product: {app.diagnostics.hasProduct ? "yes" : "no"}</span>
            <span>
              Real users: {app.diagnostics.hasRealUsers ? "yes" : "no"}
            </span>
          </div>
        </aside>
      </div>
    </article>
  );
}
