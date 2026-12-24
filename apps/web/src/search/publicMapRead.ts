import { createPublicMapContext } from "./data";

import { readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";

export async function loadPublishedMapContext() {
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  return createPublicMapContext(jobs, events);
}

export async function getPublicMapObjectInspector(itemId: string) {
  return (
    (await loadPublishedMapContext()).inspectors([itemId]).get(itemId) ?? null
  );
}

export async function getPublicMapObjectInspectors(itemIds: readonly string[]) {
  return (await loadPublishedMapContext()).inspectors(itemIds);
}

export async function getPublicMapItems() {
  return [...(await loadPublishedMapContext()).items];
}
