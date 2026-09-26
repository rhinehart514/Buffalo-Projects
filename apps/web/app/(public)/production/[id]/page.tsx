import { notFound } from "next/navigation";

import { recordIdSchema } from "@/building/contracts";
import { OutputView, PublicBuildFrame } from "@/building/ui/PublicBuildViews";
import { getPublicOutput } from "@/weeklyProduction/service";

export const dynamic = "force-dynamic";
export default async function OutputPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!recordIdSchema.safeParse(id).success) {
    notFound();
  }
  const output = await getPublicOutput(id);
  if (!output) {
    notFound();
  }
  return (
    <PublicBuildFrame
      title={output.title}
      description="One inspectable output from the weekly production record."
    >
      <OutputView output={output} />
    </PublicBuildFrame>
  );
}
