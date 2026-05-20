import { SectionHeader } from "./SectionHeader";

import type { Vouch } from "@/types/accelerator";

interface Props {
  vouches: Vouch[];
}

export function ProjectVouches({ vouches }: Props) {
  return (
    <div className="space-y-4">
      <SectionHeader
        label="Vouches"
        title="Outside validation."
        detail="Named people can validate the contribution, outcome, and context."
        count={`${vouches.length} vouch${vouches.length === 1 ? "" : "es"}`}
      />
      <div className="grid gap-3">
        {vouches.map((v) => (
          <div
            key={v.id}
            className="space-y-2 rounded-card border border-glass-border bg-background px-5 py-4"
          >
            {v.text && (
              <p className="text-[15px] leading-7 text-foreground">
                &ldquo;{v.text}&rdquo;
              </p>
            )}
            {v.contribution && (
              <p className="text-xs text-foreground-secondary">
                {v.contribution}
              </p>
            )}
            {v.outcome && (
              <p className="text-xs text-primary/80">{v.outcome}</p>
            )}
            <p className="text-xs font-medium text-foreground">
              {v.authorName ? v.authorName : "Anonymous"}
              {v.authorRole ? `, ${v.authorRole}` : ""}
              {v.relationship ? ` · ${v.relationship}` : ""}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
