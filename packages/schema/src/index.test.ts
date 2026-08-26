import { describe, expect, it } from "vitest";
import {
  cohortInterestSchema,
  cohortInterestSubmissionSchema,
  projectSchema,
  workEntrySchema,
} from "./index";

describe("shared schemas", () => {
  it("normalizes an interest submission while requiring explicit consent", () => {
    const parsed = cohortInterestSubmissionSchema.parse({
      email: "  PERSON@Example.COM ",
      communicationConsent: true,
      exploration: "I want to learn how to ship a small tool.",
    });

    expect(parsed.email).toBe("person@example.com");
    expect(() =>
      cohortInterestSubmissionSchema.parse({
        email: "person@example.com",
        communicationConsent: false,
      }),
    ).toThrow();
  });

  it("keeps work-entry ownership mutually exclusive", () => {
    const entry = {
      id: "entry-1",
      builderId: "builder-1",
      source: "manual" as const,
      title: "Shipped a fix",
      visibility: "private" as const,
      dateKey: "2026-08-25",
      occurredAt: new Date("2026-08-25"),
      createdAt: new Date("2026-08-25"),
      projectId: "project-1",
      externalProjectRefId: "external-1",
    };

    expect(workEntrySchema.safeParse(entry).success).toBe(false);
  });

  it("defaults project privacy to private and rejects invalid URLs", () => {
    const result = projectSchema.safeParse({
      id: "project-1",
      builderId: "builder-1",
      title: "Private project",
      createdAt: new Date(),
      lastActiveAt: new Date(),
      projectUrl: "not-a-url",
    });

    expect(result.success).toBe(false);
    expect(
      projectSchema.parse({
        id: "project-1",
        builderId: "builder-1",
        title: "Private project",
        createdAt: new Date(),
        lastActiveAt: new Date(),
      }).privacy,
    ).toBe("private");
  });

  it("strips contact fields from unsubscribed rows", () => {
    const parsed = cohortInterestSchema.parse({
      id: "interest-1",
      source: "open_cohorts_landing",
      status: "unsubscribed",
      email: "person@example.com",
      unsubscribedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect(parsed).not.toHaveProperty("email");
  });

  it("accepts pending interest without treating requested consent as active", () => {
    const parsed = cohortInterestSchema.parse({
      id: "interest-1",
      source: "open_cohorts_landing",
      status: "pending",
      email: "person@example.com",
      communicationConsentRequested: true,
      communicationConsentRequestedAt: new Date(),
      unsubscribedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect(parsed.status).toBe("pending");
    expect(parsed).not.toHaveProperty("communicationConsent");
    expect(parsed).not.toHaveProperty("communicationConsentAt");
  });
});
