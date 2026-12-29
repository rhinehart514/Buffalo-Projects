import catalogJson from "./catalog.json";
import { classCatalogSchema, type ClassListing } from "./contracts";

/** Parsed once; a class that breaks its contract fails the build and tests. */
export const CLASSES: readonly ClassListing[] =
  classCatalogSchema.parse(catalogJson);

/** A class with the next day someone can start it; null when it has no dates. */
export interface ClassToday extends ClassListing {
  readonly next: string | null;
}

/**
 * What can still be joined, soonest first. One whose dates have all passed is
 * gone; one that never had dates stands until its words stop counting.
 */
export function classesOn(
  today: string,
  classes: readonly ClassListing[] = CLASSES,
): ClassToday[] {
  return classes
    .map((item) => ({
      ...item,
      next: item.starts.find((day) => day >= today) ?? null,
    }))
    .filter(({ starts, next, until }) =>
      starts.length ? next !== null : !until || until >= today,
    )
    .sort((a, b) =>
      (a.next ?? a.until ?? "9999").localeCompare(b.next ?? b.until ?? "9999"),
    );
}
