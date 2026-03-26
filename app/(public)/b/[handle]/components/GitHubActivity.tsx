import type { GitHubStats } from "@/types/accelerator";

function relativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) {
    return "just now";
  }
  if (diffMins < 60) {
    return `${diffMins}m ago`;
  }
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  if (diffDays === 1) {
    return "yesterday";
  }
  if (diffDays < 30) {
    return `${diffDays}d ago`;
  }
  return `${Math.floor(diffDays / 30)}mo ago`;
}

interface Props {
  recentCommits: GitHubStats["recentCommits"];
  releases: GitHubStats["releases"];
}

type ActivityItem =
  | { type: "commit"; message: string; repo: string; date: string; sha: string }
  | { type: "release"; tag: string; name: string; repo: string; date: string };

export function GitHubActivity({ recentCommits, releases }: Props) {
  // Merge and sort by date, take 5
  const items: ActivityItem[] = [
    ...recentCommits.map(
      (c) => ({ type: "commit" as const, ...c }),
    ),
    ...releases.map(
      (r) => ({ type: "release" as const, ...r }),
    ),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
        RECENT ACTIVITY
      </p>
      <div className="rounded-lg border border-border bg-card divide-y divide-border">
        {items.map((item, i) => (
          <div key={i} className="px-4 py-2.5 flex items-start gap-3">
            <span className="mt-0.5 text-[10px] text-foreground/30 font-mono shrink-0 w-5">
              {item.type === "commit" ? "C" : "R"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-foreground/70 truncate">
                {item.type === "commit"
                  ? item.message
                  : `${item.tag} — ${item.name}`}
              </p>
              <p className="text-[10px] text-foreground/30">
                {item.repo} · {relativeTime(item.date)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
