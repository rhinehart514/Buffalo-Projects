/** A conditional Project write lost its optimistic-concurrency race. */
export class ProjectWriteConflictError extends Error {
  constructor() {
    super("Project changed before the conditional write committed");
    this.name = "ProjectWriteConflictError";
  }
}

/** A Project mutation lost authority to an account lifecycle transition. */
export class ProjectLifecycleConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProjectLifecycleConflictError";
  }
}
