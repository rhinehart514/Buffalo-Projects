"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Public acquisition is dark; a sent builder record stays light. */
export function PublicThemeProvider({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const pathname = usePathname();
  const scope = pathname.startsWith("/b/") ? "landing-light" : "dark";

  return (
    <div className={`${scope}${className ? ` ${className}` : ""}`}>
      {children}
    </div>
  );
}
