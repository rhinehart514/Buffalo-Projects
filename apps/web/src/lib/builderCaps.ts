/** Raised when one Builder reaches a lifetime ceiling on what they can create. */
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
