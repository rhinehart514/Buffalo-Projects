import type { Metadata } from "next";
import { notFound } from "next/navigation";

/*
 * Nothing about a builder is public (12/8), so the server renders nobody's
 * page: every visitor gets the noindex 404, and the not-found boundary opens
 * the owner's own page, read for them in the browser by OwnerSwitch.
 */

export const metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
} satisfies Metadata;

export default function BuilderRoute(): never {
  notFound();
}
