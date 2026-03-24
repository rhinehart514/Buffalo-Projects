import type { Metadata } from "next";

import { COHORT } from "@/constants/cohort";

export const metadata: Metadata = {
  title: "Coming Soon — Buffalo Projects",
  description:
    "Buffalo Projects launches Spring 2026. Build something real. Get seen for it.",
};

export default function ComingSoonPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center">
      <div className="max-w-md space-y-6">
        {/* Brand */}
        <h1 className="text-2xl font-bold tracking-tight text-white font-display">
          Buffalo Projects
        </h1>

        {/* Status */}
        <p className="text-lg text-white/60">Coming Soon</p>

        {/* Date */}
        <p className="text-sm text-white/30">
          {COHORT.name} · Starts April 7
        </p>

        {/* CTA — mailto since /signup redirects back here in coming-soon mode */}
        <a
          href="mailto:hello@buffaloprojects.com?subject=Notify me when Buffalo Projects launches"
          className="inline-block rounded-full bg-white text-black px-8 py-3 text-sm font-medium hover:bg-white/90 transition-colors"
        >
          Get notified
        </a>
      </div>
    </div>
  );
}
