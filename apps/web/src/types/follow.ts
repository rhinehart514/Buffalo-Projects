// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FOLLOWS — mentor/recruiter follows a builder. Drives milestone-publish
// fan-out emails and the /app/network mentor view.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface Follow {
  /** Composite ID: `${followerUid}_${builderUid}` */
  id: string;
  followerUid: string;
  followerHandle?: string;
  followerName?: string;
  builderUid: string;
  builderHandle: string;
  /** ISO timestamp. */
  createdAt: string;
}

export function followId(followerUid: string, builderUid: string): string {
  return `${followerUid}_${builderUid}`;
}
