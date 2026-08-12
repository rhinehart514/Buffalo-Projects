"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Route-owned public registers: editorial acquisition, dark reference, or light records. */
export function PublicThemeProvider({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const pathname = usePathname();
  const scope =
    pathname === "/"
      ? "design-stack"
      : pathname.startsWith("/b/")
        ? "landing-light"
        : "dark";

  return (
    <div className={`${scope}${className ? ` ${className}` : ""}`}>
      {children}
    </div>
  );
}
