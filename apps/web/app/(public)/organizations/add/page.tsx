import { RegisterPreview } from "../FormPreview";
import { organizationPictures } from "../pictures";

import { AddOrganization } from "./screen";

import { publicPageMetadata } from "@/lib/publicPages";
import { listPublicOrganizationProjections } from "@/organizations/capabilities";

export const metadata = publicPageMetadata({
  title: { absolute: "Register your organization | Buffalo Projects" },
  robots: { index: false, follow: true },
});

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AddOrganizationPage() {
  // The busiest listed page shows what a listed page holds: a real one.
  const example =
    [...(await listPublicOrganizationProjections())]
      .filter(
        (projection) => projection.organization.identityState !== "contested",
      )
      .sort(
        (a, b) =>
          b.events.length + b.jobs.length - (a.events.length + a.jobs.length),
      )[0] ?? null;
  return (
    <AddOrganization
      aside={
        <RegisterPreview
          example={example}
          picture={example ? organizationPictures().mark(example) : null}
        />
      }
    />
  );
}
