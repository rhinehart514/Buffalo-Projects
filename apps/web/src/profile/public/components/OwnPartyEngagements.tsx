"use client";

import { useCallback, useEffect, useState } from "react";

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
import record from "@/profile/public/record/Record.module.css";
import type { EngagementView } from "@/projectEngagements/contracts";

import "@/tokens/profileInstrument.css";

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
    <section className={record["plate"]} aria-label="Taking part">
      <div className={record["plateHead"]}>
        <h3 className={record["plateTitle"]}>Taking part</h3>
        <p className={record["plateNote"]}>
          Projects that name you. Only you see this until you both say yes.
        </p>
      </div>
      <div className={record["inset"]}>
        <div
          data-instrument=""
          className={cn(instrument["screen"], engagements["layer"])}
        >
          <EngagementRows
            views={views}
            send={send}
            onChanged={() => void read()}
          />
        </div>
      </div>
    </section>
  );
}
