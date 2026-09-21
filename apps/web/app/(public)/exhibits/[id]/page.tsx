import Image from "next/image";
import { notFound } from "next/navigation";
import QRCode from "qrcode";

import { recordIdSchema } from "@/building/contracts";
import { ExhibitView, PublicBuildFrame } from "@/building/ui/PublicBuildViews";
import { getPublicExhibit } from "@/exhibits/service";

export const dynamic = "force-dynamic";
export default async function ExhibitPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!recordIdSchema.safeParse(id).success) {
    notFound();
  }
  const exhibit = await getPublicExhibit(id);
  if (!exhibit) {
    notFound();
  }
  const qr = await QRCode.toDataURL(exhibit.url, {
    width: 256,
    margin: 2,
    errorCorrectionLevel: "M",
  });
  return (
    <PublicBuildFrame
      title={exhibit.title}
      description="An owner-approved view of work in progress and evidence of what changed."
    >
      <ExhibitView
        exhibit={exhibit}
        qr={
          <Image
            src={qr}
            width={128}
            height={128}
            unoptimized
            alt={`QR code for ${exhibit.title}'s canonical exhibit page`}
            className="build-qr"
          />
        }
      />
    </PublicBuildFrame>
  );
}
