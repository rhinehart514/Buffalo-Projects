import type { Metadata } from "next";

import { DataTest } from "./screen";

import { commonsAccess } from "@/community-commons/http";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = {
  title: "Community Commons · Data test",
  robots: { index: false, follow: false },
};
export default async function Page() {
  // An unauthenticated render contains no dataset, including React server payloads.
  return <DataTest unlocked={await commonsAccess.authorized()} />;
}
