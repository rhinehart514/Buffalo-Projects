import type { Metadata } from "next";

import { DesignLab } from "./lab/DesignLab";
import { normalizeLabSelection } from "./lab/model";

export const metadata: Metadata = {
  title: "Design directions — Buffalo Projects",
  description:
    "A local visual laboratory for comparing Buffalo Projects product directions.",
  robots: { index: false, follow: false },
};

export default async function DesignPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const selection = normalizeLabSelection(await searchParams);

  return <DesignLab initialSelection={selection} />;
}
