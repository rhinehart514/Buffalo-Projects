/**
 * Lifetime ceilings on what one Builder can create. Far above any real
 * portfolio; they exist so a script with a valid session or API key cannot
 * grow storage and page builds without bound.
 */
export const MAX_PROJECTS_PER_BUILDER = 200;
export const MAX_WORK_ENTRIES_PER_BUILDER = 5_000;

export class BuilderCapError extends Error {
  constructor(
    readonly resource: "projects" | "work entries",
    readonly cap: number,
  ) {
    super(
      `You've reached the limit of ${cap.toLocaleString("en-US")} ${resource}. Delete some before adding more, or contact Buffalo Projects to raise it.`,
    );
    this.name = "BuilderCapError";
  }
}

export function builderCapResponse(error: BuilderCapError): Response {
  return Response.json(
    { error: error.message, code: "BUILDER_CAP_REACHED", cap: error.cap },
    { status: 409 },
  );
}
