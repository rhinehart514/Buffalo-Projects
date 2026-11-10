"use client";

import { LinkScreen } from "@/exchanges/ui/LinkScreen";
import { SharedProject } from "@/profile/workspace/SharedProject";

/** One link, two kinds of page: a shared project, or any other exchange. */
export function Opened({ token }: { token: string }) {
  return (
    <LinkScreen
      token={token}
      share={(view) => <SharedProject view={view} token={token} />}
    />
  );
}
