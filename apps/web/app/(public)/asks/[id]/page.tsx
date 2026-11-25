import { recordIdSchema } from "@buffalo/schema";
import { notFound } from "next/navigation";

import { AskResponseForm } from "@/building/ui/AskResponseForm";
import { PublicBuildFrame } from "@/building/ui/PublicBuildViews";
import { getPublicAsk } from "@/projectAsks/service";
import { AskTakePartForm } from "@/projectEngagements/ui/AskTakePartForm";

export const dynamic = "force-dynamic";
export default async function AskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!recordIdSchema.safeParse(id).success) {
    notFound();
  }
  const ask = await getPublicAsk(id);
  if (!ask) {
    notFound();
  }
  return (
    <PublicBuildFrame
      title={ask.title}
      description={`${ask.kind === "need" ? "Request" : "Offer"} · ${ask.status} · expires ${ask.expiresOn}`}
    >
      <article className="build-exhibit">
        <p className="build-preview">{ask.text}</p>
        {ask.resolution ? (
          <p>
            <strong>Resolution:</strong> {ask.resolution}
          </p>
        ) : null}
        <small>
          Last updated {ask.updatedAt}. The source Project owner controls this
          request. Responding is not a commitment, referral or grant of access.
        </small>
        {ask.status === "open" ? (
          <>
            <AskResponseForm askId={ask.id} />
            <AskTakePartForm askId={ask.id} />
          </>
        ) : (
          <p>This ask is {ask.status}; new responses are closed.</p>
        )}
      </article>
    </PublicBuildFrame>
  );
}
