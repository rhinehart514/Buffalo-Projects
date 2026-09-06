"use client";

import { usePathname } from "next/navigation";

import { PublicShellNav } from "@/components/public/PublicShellNav";

/** Detail and reading routes share the public navigation treatment. */
export function PublicUtilityNav() {
  const pathname = usePathname();
  if (pathname === "/jobs" || pathname === "/events") {
    return null;
  }
  return <PublicShellNav position="sticky" />;
}
