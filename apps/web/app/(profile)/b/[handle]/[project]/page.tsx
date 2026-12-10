import type { Metadata } from "next";
import { notFound } from "next/navigation";

/* Owner-only, like /b/[handle]: the not-found boundary opens the owner's project. */

export const metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
} satisfies Metadata;

export default function ProjectRoute(): never {
  notFound();
}
