import { orderTokenSchema } from "@buffalo/schema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FormPage } from "@/components/patterns/FormPage";
import { YourOrderScreen } from "@/profile/public/orders/YourOrderScreen";
import { orderPagesOpen } from "@/projectRecord/orderPageStore";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your order",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** One buyer's order, on the private link only they have: where it is, cancel, delete. */
export default async function YourOrderPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!orderPagesOpen() || !orderTokenSchema.safeParse(token).success) {
    notFound();
  }
  return (
    <FormPage width="narrow" align="top">
      <YourOrderScreen token={token} />
    </FormPage>
  );
}
