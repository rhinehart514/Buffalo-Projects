import type { ReactNode } from "react";

import { GtmUtilityNav } from "./GtmUtilityNav";

/**
 * Standalone public utilities own their full viewport without inheriting the
 * Public cohort landing-page shell. They still share root providers and link
 * back to the current Buffalo Projects experience where useful.
 */
export default function GtmLayout({ children }: { children: ReactNode }) {
  return (
    <div className="dark min-h-screen bg-black text-white">
      <GtmUtilityNav />
      {children}
    </div>
  );
}
