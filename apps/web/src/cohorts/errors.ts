export type CohortAccessErrorCode =
  | "unavailable"
  | "forbidden"
  | "invalid-input"
  | "not-found"
  | "space-manager-unavailable";

export class CohortCapabilityError extends Error {
  readonly code: CohortAccessErrorCode;

  constructor(code: CohortAccessErrorCode, message: string) {
    super(message);
    this.name = "CohortCapabilityError";
    this.code = code;
  }
}
