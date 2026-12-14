import type { Metadata } from "next";

import { AgentsScreen } from "@/profile/agents/AgentsScreen";

export const metadata: Metadata = {
  title: "Agents",
  robots: { index: false, follow: false },
};

/** Your agents: signed in only; the screen sends anyone else to sign in. */
export default function AgentsRoute() {
  return <AgentsScreen />;
}
