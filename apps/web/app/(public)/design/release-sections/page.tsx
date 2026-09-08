import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ReleaseSections } from "./ReleaseSections";

export const metadata: Metadata = {
  title: { absolute: "Release sections — Buffalo Projects" },
  robots: { index: false, follow: false },
};

export default function ReleaseSectionsPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <ReleaseSections />;
}
