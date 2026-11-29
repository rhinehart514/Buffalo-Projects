import type { Metadata } from "next";
import type { ReactNode } from "react";

// The address carries the secret that takes a vouch back: it stays out of
// search indexes and is never sent on as a referrer.
export const metadata: Metadata = {
  title: "Take back a vouch",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function TakeBackLayout({ children }: { children: ReactNode }) {
  return children;
}
