import type { Metadata } from "next";

import { DeadLink } from "../../../(link)/x/[token]/DeadLink";

import { ownerForAskLink } from "@/exchanges/store";
import { QuestionScreen } from "@/exchanges/ui/QuestionScreen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ask a question",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * The page someone opens to put a question to a person. No account. A link
 * that opens nothing says so here; a failed read throws to the error boundary
 * rather than passing for a dead link.
 */
export default async function QuestionPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!(await ownerForAskLink(token))) {
    return (
      <DeadLink>
        It was replaced, turned off, or copied wrong. Ask the person who shared
        it for a new one.
      </DeadLink>
    );
  }
  return <QuestionScreen token={token} />;
}
