// The addresses of pages other pages link to. A slug or id is encoded here, so
// a caller never has to.

export const PROJECTS_PATH = "/projects";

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
