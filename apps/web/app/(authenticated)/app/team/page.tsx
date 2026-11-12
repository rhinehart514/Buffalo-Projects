import type { Metadata } from "next";

import { TeamRoute } from "./TeamRoute";

export const metadata: Metadata = {
  title: "Team | Buffalo Projects",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <TeamRoute />;
}
