import type { Metadata } from "next";

import { NetworkLaunchStudy } from "./NetworkLaunchStudy";

export const metadata: Metadata = {
  title: {
    absolute:
      "Organization, Space, and Profile launch study — Buffalo Projects",
  },
  robots: { index: false, follow: false },
};

export default function NetworkLaunchStudyPage() {
  return <NetworkLaunchStudy />;
}
