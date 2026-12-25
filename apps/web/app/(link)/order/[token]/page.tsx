import { orderTokenSchema } from "@buffalo/schema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FormPage } from "@/components/patterns/FormPage";
import { OrderScreen } from "@/profile/public/orders/OrderScreen";
import { orderPagesOpen } from "@/projectRecord/orderPageStore";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order page",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * What someone makes, on the link they sent: pick, say who you are, send. No
 * sign-in, and no payment here. Off (ORDER_PAGES_OPEN), it doesn't exist.
 */
export default async function OrderPage({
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
      <OrderScreen token={token} />
    </FormPage>
  );
}
