/** The last segment of a site path: "/jobs/employers/acme" reads "acme". */
export function lastPathSegment(path: string): string {
  return path.split("/").at(-1) ?? path;
}
