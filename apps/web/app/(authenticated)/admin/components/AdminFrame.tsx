import type { ReactNode } from "react";

import { adminSection, type AdminPlace } from "../sections";

import { AdminNav } from "./AdminNav";

import { PageHead } from "@/components/patterns/PageHead";

/**
 * Admin's frame: its sections listed down the left from 1280px (one line
 * that scrolls sideways below that), the open section's title and one line
 * under it, then the section flat on the canvas. Every section is a link,
 * so an operator can send one or open it in a new tab.
 */
export function AdminFrame({
  current,
  children,
}: {
  current: AdminPlace;
  children: ReactNode;
}) {
  const section = adminSection(current);
  return (
    <div className="w-full max-w-page px-(--page-gutter) pt-(--page-top) pb-(--page-bottom) font-sans text-ink">
      <div className="xl:flex xl:items-start xl:gap-12">
        <AdminNav current={current} />
        <div className="min-w-0 flex-1">
          <PageHead title={section.label} summary={section.summary} />
          <div className="mt-8 grid min-w-0 gap-10">{children}</div>
        </div>
      </div>
    </div>
  );
}
