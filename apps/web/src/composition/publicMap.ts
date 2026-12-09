import { readEventContext, type EventReadContext } from "@/events/readContext";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { createPublicMapContext } from "@/map/data";
import { todayIso } from "@/time/buffaloDate";

export async function loadPublishedMapContext(
  today = todayIso(),
  generatedAt = new Date().toISOString(),
  eventContext?: EventReadContext,
) {
  await ensureOrganizationRecord();
  const capturedEvents = eventContext ?? (await readEventContext(today));
  return createPublicMapContext(today, generatedAt, capturedEvents.events);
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
