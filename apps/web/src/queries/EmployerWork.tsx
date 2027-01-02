import { employerRoles } from "./employerRoles";
import type { JobCollectionProjection } from "./jobCollections";

import { Link } from "@/components/common/Link";
import { DetailSection } from "@/components/patterns/Detail";
import { Grid, type GridColumn } from "@/components/patterns/Grid";
import { counted } from "@/lib/counted";

type Column = "role" | "openings" | "pay";

const COLUMNS: readonly GridColumn<Column>[] = [
  { key: "role", header: "Work", width: "fill", phone: "title" },
  {
    key: "openings",
    header: "Open now",
    width: "sm",
    numeric: true,
    phone: "meta",
  },
  {
    key: "pay",
    header: "Pay it posts",
    width: "lg",
    numeric: true,
    phone: "side",
  },
];

/** What kinds of work an employer is hiring for and what it posts for each. */
export function EmployerWork({
  projection,
}: {
  projection: Pick<JobCollectionProjection, "data">;
}) {
  const rows = employerRoles(projection.data.jobs);
  if (rows.length === 0) {
    return null;
  }
  const { label } = projection.data.collection;
  return (
    <DetailSection id="organization-work" title={`What ${label} hires for`}>
      <Grid
        look="table"
        label={`What ${label} hires for`}
        columns={COLUMNS}
        rows={rows.map(({ role, pay }) => ({
          id: role.slug,
          label: role.title,
          href: role.path,
          cells: {
            role: <Link href={role.path}>{role.title}</Link>,
            openings: counted(role.openings, "opening"),
            pay: pay ?? "Not posted",
          },
        }))}
      />
    </DetailSection>
  );
}
