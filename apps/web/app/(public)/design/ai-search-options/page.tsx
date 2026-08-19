import type { Metadata } from "next";

import { AiSearchOptions } from "./AiSearchOptions";

export const metadata: Metadata = {
  title: "AI search prototype — Buffalo Projects",
  description:
    "An interactive prototype for useful search with progressive clarification.",
  robots: { index: false, follow: false },
};

export default function AiSearchOptionsPage() {
  return <AiSearchOptions />;
}
