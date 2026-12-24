import { findPublicEvent } from "@/events/publicIndex";
import type { PublishedEvent } from "@/events/schema";
import { findPublicJob } from "@/jobs/publicIndex";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import { ensureOrganizationRecord } from "@/organizationRecord/said";
import { findPublicOrganization } from "@/organizations/capabilities";
import { eventView, type EventObjectViewModel } from "@/surfaces/events";
import { jobView, type JobObjectViewModel } from "@/surfaces/jobs";
import {
  organizationView,
  type OrganizationObjectViewModel,
} from "@/surfaces/organizations";

export interface ComposedJobObject {
  readonly record: PublishedJob;
  readonly view: JobObjectViewModel;
}

export interface ComposedEventObject {
  readonly record: PublishedEvent;
  readonly view: EventObjectViewModel;
}

export interface ComposedOrganizationObject {
  readonly projection: OrganizationPublicProjectionV1;
  readonly view: OrganizationObjectViewModel;
}

/** A published job by its page slug, with what its page shows. */
export function findComposedJob(slug: string): ComposedJobObject | null {
  const trimmed = slug.trim();
  const record = trimmed ? findPublicJob(trimmed) : null;
  return record ? { record, view: jobView(record) } : null;
}

/** A published event by id, with what its page shows. */
export function findComposedEvent(id: string): ComposedEventObject | null {
  const trimmed = id.trim();
  const record = trimmed ? findPublicEvent(trimmed) : null;
  return record ? { record, view: eventView(record) } : null;
}

/** A public organization by id or slug, with its jobs and events. */
export async function findComposedOrganization(
  idOrSlug: string,
): Promise<ComposedOrganizationObject | null> {
  await ensureOrganizationRecord();
  const found = await findPublicOrganization({ idOrSlug });
  return found.found
    ? { projection: found.projection, view: organizationView(found.projection) }
    : null;
}
