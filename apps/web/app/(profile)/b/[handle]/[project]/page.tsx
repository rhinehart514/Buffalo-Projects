import type { Metadata } from "next";
import { notFound } from "next/navigation";

/* Its people only: the not-found boundary opens the project for its owner or anyone on it. */

export const metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
} satisfies Metadata;

export default function ProjectRoute(): never {
  notFound();
}
