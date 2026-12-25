// The addresses of pages other pages link to. A slug or id is encoded here, so
// a caller never has to. Imports nothing: browser code reads an address here
// without carrying the events or the funding catalog.

export const PROJECTS_PATH = "/projects";

// The two feeds, without .xml or .json, and the funding calendar.
export const EVENTS_FEED_PATH = "/events/feed";
export const FUNDING_FEED_PATH = "/funding/feed";
export const FUNDING_CALENDAR_PATH = "/funding/calendar.ics";

export function organizationPath(slug: string): string {
  return `/organizations/${encodeURIComponent(slug)}`;
}

export function eventPath(id: string): string {
  return `/events/${encodeURIComponent(id)}`;
}

export function employerJobsPath(slug: string): string {
  return `/jobs/employer/${encodeURIComponent(slug)}`;
}

export function locationJobsPath(slug: string): string {
  return `/jobs/location/${encodeURIComponent(slug)}`;
}
