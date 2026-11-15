import type { Metadata } from "next";
import { Suspense } from "react";

import { LinkScreen } from "./screen";

export const metadata: Metadata = {
  title: "Signing you in",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function LinkPage() {
  return (
    <Suspense fallback={null}>
      <LinkScreen />
    </Suspense>
  );
}
