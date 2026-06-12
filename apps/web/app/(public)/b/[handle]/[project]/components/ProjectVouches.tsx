import { SectionHeader } from "./SectionHeader";

import { Card, CardDescription, CardMeta } from "@/components/ui-next";
import type { Vouch } from "@/types/domain";

interface Props {
  vouches: Vouch[];
}

export function ProjectVouches({ vouches }: Props) {
  // Suppress anonymous vouches — unverifiable and dilute named ones.
  const namedVouches = vouches.filter((v) => v.authorName);
  if (namedVouches.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-4">
      <SectionHeader
        label="Vouches"
        count={`${namedVouches.length} vouch${namedVouches.length === 1 ? "" : "es"}`}
      />
      <div className="grid gap-3">
        {namedVouches.map((v) => (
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
              {v.authorName}
              {v.authorRole ? `, ${v.authorRole}` : ""}
              {v.relationship ? ` · ${v.relationship}` : ""}
            </CardMeta>
          </Card>
        ))}
      </div>
    </div>
  );
}
