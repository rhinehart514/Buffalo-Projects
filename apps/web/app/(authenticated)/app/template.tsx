"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const SECTIONS = new Set(["settings", "projects"]);

/** Own the workspace scroll model without animating routine navigation. */
export default function AppTemplate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const segment = pathname.split("/")[2];
  const isProjectDetail = Boolean(segment) && !SECTIONS.has(segment ?? "");

  return (
    <div
      className={
        isProjectDetail
          ? "flex min-h-0 flex-1 flex-col"
          : "min-h-0 flex-1 overflow-y-auto"
      }
    >
      {children}
    </div>
  );
}
