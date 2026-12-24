import { collectionHoldsIndex } from "../../src/jobs/history/jobHistoryLedger";
import { MIN_INDEXABLE_COLLECTION_JOBS } from "../../src/jobs/publicPresentation";
import { getBuffaloNowProjection } from "../../src/queries/buffaloNow";
import {
  getJobCollectionProjection,
  listJobCollectionSlugs,
  type JobCollectionKind,
} from "../../src/queries/jobCollections";

/**
 * Prints the job collections the production server renders from the
 * published snapshot, as JSON. publishedJobCollections.ts runs this through
 * tsx because Playwright's ESM loader cannot import the snapshot JSON modules.
 */
function collections(kind: JobCollectionKind) {
  const buffaloNow = getBuffaloNowProjection();
  return listJobCollectionSlugs(kind, buffaloNow).flatMap((slug) => {
    const projection = getJobCollectionProjection(kind, slug, buffaloNow);
    if (!projection) {
      return [];
    }
    const { label, indexable } = projection.data.collection;
    const jobCount = projection.data.jobs.length;
    // A page that dipped below the floor keeps its index for a while.
    const indexed =
      indexable ||
      collectionHoldsIndex(kind, slug, jobCount, MIN_INDEXABLE_COLLECTION_JOBS);
    return [{ slug, label, indexable, indexed, jobCount }];
  });
}

const kind = process.argv[2];
if (kind !== "employer" && kind !== "location" && kind !== "sector") {
  throw new Error(`Unknown job collection kind: ${String(kind)}`);
}
process.stdout.write(JSON.stringify(collections(kind)));
