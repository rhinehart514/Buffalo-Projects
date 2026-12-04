import type { Metadata } from "next";

import { FormPage } from "@/components/patterns/FormPage";
import { QuestionScreen } from "@/exchanges/ui/QuestionScreen";

export const metadata: Metadata = {
  title: "Ask a question",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** The page someone opens to put a question to a person. No account. */
export default async function QuestionPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <FormPage>
      <QuestionScreen token={(await params).token} />
    </FormPage>
  );
}
