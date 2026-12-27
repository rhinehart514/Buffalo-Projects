import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Door } from "@/whole/Door";
import { wholeOpen, wholeOpenToAll } from "@/whole/gate";

export const metadata: Metadata = {
  title: "Buffalo Projects",
  robots: { index: false, follow: false },
};

/** The gate is read on each visit, so opening it needs no rebuild. */
export const dynamic = "force-dynamic";

export default function WholePage() {
  if (!wholeOpen()) {
    notFound();
  }
  return <Door toAll={wholeOpenToAll()} />;
}
