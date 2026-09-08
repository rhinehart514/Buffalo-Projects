import { notFound } from "next/navigation";

import { FullPageLoader } from "@/components/status/FullPageLoader";
export default function RocketLoadingPreview() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <FullPageLoader />;
}
