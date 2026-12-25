import { PROJECTS_PATH } from "@/lib/pagePaths";

const PROJECT_ID = /^[\w-]{1,128}$/u;

/**
 * Where /app sends someone: one of their projects, or Your projects; signed
 * out, sign in first and come back here.
 */
export function ownPageDestination(input: {
  readonly handle: string | null;
  readonly project: string | null;
  readonly here: string;
  /** An address pasted before signing in, offered on the page to add. */
  readonly add?: string | null;
}): string {
  if (!input.handle) {
    return `/signin?redirect=${encodeURIComponent(input.here)}`;
  }
  if (input.project && PROJECT_ID.test(input.project)) {
    return `/b/${encodeURIComponent(input.handle)}/${encodeURIComponent(input.project)}`;
  }
  return input.add
    ? `${PROJECTS_PATH}?add=${encodeURIComponent(input.add)}`
    : PROJECTS_PATH;
}
