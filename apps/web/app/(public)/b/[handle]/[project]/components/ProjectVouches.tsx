import { SectionHeader } from "./SectionHeader";

import { Card, CardDescription, CardMeta } from "@/components/ui-next";
import type { Vouch } from "@/types/accelerator";

interface Props {
  vouches: Vouch[];
}

export function ProjectVouches({ vouches }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <SectionHeader
        label="Vouches"
        title="Outside validation."
        detail="Named people can validate the contribution, outcome, and context."
        count={`${vouches.length} vouch${vouches.length === 1 ? "" : "es"}`}
      />
      <div className="grid gap-3">
        {vouches.map((v) => (
          <Card key={v.id} padding="md">
            {v.text && (
              <p className="text-[15px] leading-7 text-foreground">
                &ldquo;{v.text}&rdquo;
              </p>
            )}
            {v.contribution && (
              <CardDescription className="text-xs leading-5">
                {v.contribution}
              </CardDescription>
            )}
            {v.outcome && (
              <CardDescription className="text-xs leading-5">
                {v.outcome}
              </CardDescription>
            )}
            <CardMeta className="normal-case tracking-normal text-foreground">
              {v.authorName ? v.authorName : "Anonymous"}
              {v.authorRole ? `, ${v.authorRole}` : ""}
              {v.relationship ? ` · ${v.relationship}` : ""}
            </CardMeta>
          </Card>
        ))}
      </div>
    </div>
  );
}
