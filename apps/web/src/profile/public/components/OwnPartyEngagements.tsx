"use client";

import { useCallback, useEffect, useState } from "react";

import { BentoTile } from "@/components/composition/Bento";
import { cn } from "@/lib/utils";
import {
  PARTY_ENGAGEMENTS,
  BUILDER_ENGAGEMENTS,
  readEngagements,
  sendEngagement,
  type EngagementMove,
} from "@/profile/engagementClient";
import { EngagementRows } from "@/profile/EngagementRows";
import engagements from "@/profile/Engagements.module.css";
import instrument from "@/profile/Instrument.module.css";
import { useProfileOwner } from "@/profile/owner";
import type { EngagementView } from "@/projectEngagements/contracts";

/**
 * What other builders' projects have named this person in, for the page's
 * owner alone: a request waiting for their word, work they are part of, work
 * delivered to them. They answer it here, in place. Everyone else sees only
 * what both sides agreed to show, as a credit.
 */
export function OwnPartyEngagements({ handle }: { handle: string }) {
  const owner = useProfileOwner(handle);
  const [views, setViews] = useState<readonly EngagementView[] | null>(null);
  const read = useCallback(async () => {
    try {
      setViews(await readEngagements(PARTY_ENGAGEMENTS));
    } catch {
      setViews(null);
    }
  }, []);
  useEffect(() => {
    if (owner) {
      void read();
    }
  }, [owner, read]);

  if (!owner || !views || views.length === 0) {
    return null;
  }
  const send = (command: EngagementMove) =>
    sendEngagement(BUILDER_ENGAGEMENTS, command);
  return (
    <BentoTile span={2} className="self-start">
      <h3 className="text-sm font-medium text-foreground">Taking part</h3>
      <p className="mt-1 text-[12px] text-foreground-tertiary">
        Projects that name you. Only you see this until you both say yes.
      </p>
      <div
        data-instrument=""
        className={cn(instrument["screen"], engagements["layer"], "mt-3")}
      >
        <EngagementRows
          views={views}
          send={send}
          onChanged={() => void read()}
        />
      </div>
    </BentoTile>
  );
}
