import type { ReactNode } from "react";

import { AuthProviders } from "../auth-providers";

import { cx } from "@/whole/cx";

/** The new app draws its own frame, so nothing of the site's shell is here. */
export default function WholeLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProviders>
      <div className={cx("whole")} id="whole">
        {children}
      </div>
    </AuthProviders>
  );
}
