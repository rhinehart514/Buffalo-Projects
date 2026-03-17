"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { AdaptiveNav } from "@/components/unified/AdaptiveNav";

export default function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isEditor = pathname.startsWith("/edit/");

  // Editor mode: AdaptiveNav renders its own floating pill
  if (isEditor) {
    return (
      <>
        <AdaptiveNav />
        {children}
      </>
    );
  }

  // Standard mode: nav bar + content
  return (
    <div className="min-h-screen bg-[#09090b]">
      <AdaptiveNav />
      {children}
    </div>
  );
}
