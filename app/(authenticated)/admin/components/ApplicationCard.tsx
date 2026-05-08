import type { Application } from "../types";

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
    <div className="rounded-[20px] border border-glass-border bg-glass-fill p-6 backdrop-blur-[56px]">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-semibold text-foreground">{app.name}</h3>
          <p className="text-sm text-foreground-secondary">
            {app.email} · {app.school || "no school"} ·{" "}
            <span className="text-primary">{app.track}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-foreground-secondary">
            diag: {diagScore}/4
          </span>
          {app.status === "pending" ? (
            <>
              <button
                onClick={() => onDecision(app.id, "accepted")}
                className="rounded bg-success px-3 py-1 text-xs text-success-foreground hover:bg-success/90"
              >
                accept
              </button>
              <button
                onClick={() => onDecision(app.id, "rejected")}
                className="rounded bg-destructive/50 px-3 py-1 text-xs text-destructive-foreground hover:bg-destructive"
              >
                reject
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <span
                className={`text-xs ${app.status === "accepted" ? "text-success" : "text-destructive"}`}
              >
                {app.status}
              </span>
              {app.status === "accepted" && app.inviteStatus && (
                <span
                  className={`text-xs px-2 py-0.5 rounded ${
                    app.inviteStatus === "claimed"
                      ? "bg-primary/20 text-primary"
                      : "bg-warning-muted text-warning"
                  }`}
                >
                  {app.inviteStatus === "claimed" ? "joined" : "invite sent"}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-3">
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

      <div className="mt-4 flex gap-4 text-xs text-foreground-secondary">
        <span>idea: {app.diagnostics.hasIdea ? "\u2713" : "\u2717"}</span>
        <span>
          users: {app.diagnostics.talkedToUsers ? "\u2713" : "\u2717"}
        </span>
        <span>product: {app.diagnostics.hasProduct ? "\u2713" : "\u2717"}</span>
        <span>
          real users: {app.diagnostics.hasRealUsers ? "\u2713" : "\u2717"}
        </span>
      </div>
    </div>
  );
}
