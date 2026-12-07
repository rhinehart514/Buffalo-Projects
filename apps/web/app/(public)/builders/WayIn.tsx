"use client";

import { Link } from "@/components/common/Link";
import { useAuthStore } from "@/stores/authStore";

/**
 * The page's way in. Someone already signed in has a record to go to, so the
 * link takes them to their projects instead of the door they came through.
 */
export function WayIn({ href, label }: { href: string; label: string }) {
  const signedIn = useAuthStore((state) => state.user !== null);
  return signedIn ? (
    <Link href="/app">Your projects</Link>
  ) : (
    <Link href={href}>{label}</Link>
  );
}
