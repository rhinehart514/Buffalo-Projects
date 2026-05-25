import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Programs paused — Buffalo Projects",
  description:
    "Programs are deferred while Buffalo Projects focuses this public launch on proof pages, vouches, and builder discovery.",
  robots: { index: false, follow: true },
};

export default function ProgramDetailPage() {
  notFound();
}
