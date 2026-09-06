import Link from "next/link";

import {
  OrganizationPublicView,
  type OrganizationSpaceLink,
} from "../../../../(public)/organizations/[slug]/OrganizationPublicView";

import { ButtonLink } from "@/components/ui/Button";
import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";

export function LiveOrganizationRecord({
  projection,
  state = "live",
  spaces = [],
}: {
  readonly projection: OrganizationPublicProjectionV1;
  readonly state?: "live" | "preview";
  readonly spaces?: readonly OrganizationSpaceLink[];
}) {
  const organization = projection.organization;
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-background">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-8">
        <div>
          <p className="eyebrow-strong">
            {state === "preview" ? "Preview" : "Published page"}
          </p>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-foreground-secondary">
            {state === "preview"
              ? "This shows how the public record will look. Publishing commits this authored draft."
              : "Source-owned records retain their publishers and history."}
          </p>
        </div>
        {state === "live" ? (
          <ButtonLink
            render={
              <Link
                href={`/organizations/${encodeURIComponent(organization.slug)}`}
              />
            }
            variant="secondary"
            size="sm"
          >
            Open live page
          </ButtonLink>
        ) : null}
      </div>
      <OrganizationPublicView projection={projection} spaces={spaces} />
    </section>
  );
}
