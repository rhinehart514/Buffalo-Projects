import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Buffalo Projects is open",
  description: "Buffalo Projects is open. Start with one project.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function UnlockPage() {
  redirect("/join");
}
