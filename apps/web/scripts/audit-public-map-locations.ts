import { getPublicMapItems } from "../src/map/data";
import { locateJobPlaces, type PublicMapJobInput } from "../src/map/publicMap";

const INTENTIONALLY_NON_SPATIAL =
  /\b(?:online|remote|virtual|private|off-site|field|all .+ locations|different .+ locations|website|eventbrite|pathway|registered participants|distribution operations|location not (?:listed|published)|working at home|rochester hq)\b/i;

function auditJobOpening(
  employer: string,
  opening: NonNullable<(typeof items)[number]["openings"]>[number],
): "exact" | "area" | "intentional" | "unresolved" {
  const job: PublicMapJobInput = {
    id: opening.id,
    title: opening.title,
    employer,
    location: opening.locationLabel,
    pay: null,
    deadline: null,
    applicationUrl: opening.sourceUrl,
    sourceUrl: opening.sourceUrl,
    sourceName: employer,
    checkedAt: "2026-08-18",
    detailPath: opening.detailPath,
    image: null,
    employerPath: "",
  };
  const placements = locateJobPlaces(job);
  if (placements.some((geometry) => geometry.precision === "address")) {
    return "exact";
  }
  if (placements.some((geometry) => geometry.precision === "area")) {
    return "area";
  }
  return INTENTIONALLY_NON_SPATIAL.test(opening.locationLabel)
    ? "intentional"
    : "unresolved";
}

const items = getPublicMapItems("2026-08-18");
let total = 0;
let exact = 0;
let area = 0;
let intentionalNonSpatial = 0;
let unresolved = 0;
let missingLocation = 0;
const missingLocationItems: Array<{
  organization: string;
  title: string;
  sourceUrl: string | null;
}> = [];
const unresolvedItems: Array<{
  kind: string;
  title: string;
  location: string;
  records: number;
}> = [];

for (const item of items) {
  if (item.kind !== "job" && item.kind !== "event") {
    continue;
  }
  const records = item.openings?.length ?? 1;
  total += records;
  if (item.kind === "job" && item.openings) {
    for (const opening of item.openings) {
      if (/location not (?:listed|published)/i.test(opening.locationLabel)) {
        missingLocation += 1;
        missingLocationItems.push({
          organization: item.title,
          title: opening.title,
          sourceUrl: opening.sourceUrl,
        });
      }
      const classification = auditJobOpening(item.title, opening);
      if (classification === "exact") exact += 1;
      else if (classification === "area") area += 1;
      else if (classification === "intentional") intentionalNonSpatial += 1;
      else {
        unresolved += 1;
        unresolvedItems.push({
          kind: item.kind,
          title: `${item.title}: ${opening.title}`,
          location: opening.locationLabel,
          records: 1,
        });
      }
    }
    continue;
  }
  const placements = item.mapPlacements?.length
    ? item.mapPlacements
    : item.geometry
      ? [{ geometry: item.geometry, count: records }]
      : [];

  if (placements.length) {
    const exactPlacementCount = placements
      .filter(({ geometry }) => geometry.precision === "address")
      .reduce((total, placement) => total + placement.count, 0);
    const areaPlacementCount = placements
      .filter(({ geometry }) => geometry.precision === "area")
      .reduce((total, placement) => total + placement.count, 0);
    const exactRecords = Math.min(records, exactPlacementCount);
    const areaRecords = Math.min(records - exactRecords, areaPlacementCount);
    exact += exactRecords;
    area += areaRecords;
    const unrepresented = records - exactRecords - areaRecords;
    if (unrepresented > 0) {
      const intentionalRecords = Math.min(
        unrepresented,
        item.openings?.filter((opening) =>
          INTENTIONALLY_NON_SPATIAL.test(opening.locationLabel),
        ).length ?? 0,
      );
      intentionalNonSpatial += intentionalRecords;
      const unresolvedRecords = unrepresented - intentionalRecords;
      if (unresolvedRecords > 0) {
        unresolved += unresolvedRecords;
        unresolvedItems.push({
          kind: item.kind,
          title: item.title,
          location: item.locationLabel,
          records: unresolvedRecords,
        });
      }
    }
    continue;
  }

  if (INTENTIONALLY_NON_SPATIAL.test(item.locationLabel)) {
    intentionalNonSpatial += records;
    continue;
  }

  unresolved += records;
  unresolvedItems.push({
    kind: item.kind,
    title: item.title,
    location: item.locationLabel,
    records,
  });
}

const classified = total - unresolved;
const score = exact * 3 + area * 2 + intentionalNonSpatial;

console.log(
  JSON.stringify({
    score,
    total,
    classified,
    exact,
    area,
    intentionalNonSpatial,
    missingLocation,
    missingLocationItems,
    unresolved,
    unresolvedItems,
  }),
);

if (unresolved > 0) {
  process.exitCode = 1;
}
