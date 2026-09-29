import type {
  CohortInterestSource,
  CohortInterestSubmission,
} from "@buffalo/schema";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  partnerSignupHandler,
  type RegisterCohortInterest,
} from "../partnerSignup";

const SECRET = "test-469-secret";

let registered: [CohortInterestSubmission, CohortInterestSource][] = [];
const register: RegisterCohortInterest = (submission, source) => {
  registered.push([submission, source]);
  return Promise.resolve(Response.json({ success: true }));
};
const POST = partnerSignupHandler(register);

function request(body: string, authorization = `Bearer ${SECRET}`): Request {
  return new Request("http://localhost/api/cohort-interest/469-franklin", {
    method: "POST",
    headers: { "content-type": "application/json", authorization },
    body,
  });
}

describe("POST /api/cohort-interest/469-franklin", () => {
  beforeEach(() => {
    registered = [];
    vi.stubEnv("COHORT_INTEREST_469_FRANKLIN_SECRET", SECRET);
    vi.stubEnv("COHORT_INTEREST_ENABLED", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("registers consented sign-ups from 469 Franklin under their own source", async () => {
    const response = await POST(
      request(
        '{"email":" Person@Example.com ","name":" Pat Person ","communicationConsent":true}',
      ),
    );

    expect(response.status).toBe(200);
    expect(registered).toEqual([
      [
        {
          email: "person@example.com",
          name: "Pat Person",
          communicationConsent: true,
        },
        "469_franklin",
      ],
    ]);
  });

  it("rejects requests without the shared secret before reading them", async () => {
    for (const authorization of ["", "Bearer wrong-secret", SECRET]) {
      const response = await POST(
        request(
          '{"email":"person@example.com","communicationConsent":true}',
          authorization,
        ),
      );
      expect(response.status).toBe(401);
    }
    expect(registered).toEqual([]);
  });

  it("rejects every request when no secret is configured", async () => {
    vi.stubEnv("COHORT_INTEREST_469_FRANKLIN_SECRET", "");
    const response = await POST(
      request(
        '{"email":"person@example.com","communicationConsent":true}',
        "Bearer ",
      ),
    );

    expect(response.status).toBe(401);
    expect(registered).toEqual([]);
  });

  it("requires explicit communication consent and a valid body", async () => {
    for (const body of [
      '{"email":"person@example.com"}',
      '{"email":"person@example.com","communicationConsent":"yes"}',
      '{"email":"not-an-email","communicationConsent":true}',
      '[{"email":"person@example.com","communicationConsent":true}]',
      "null",
      "{not json",
    ]) {
      const response = await POST(request(body));
      expect(response.status).toBe(400);
    }
    expect(registered).toEqual([]);
  });

  it("keeps names within the stored length and drops blank ones", async () => {
    await POST(
      request(
        `{"email":"a@example.com","name":"${"N".repeat(200)}","communicationConsent":true}`,
      ),
    );
    await POST(
      request(
        '{"email":"b@example.com","name":"   ","communicationConsent":true}',
      ),
    );

    expect(registered.map(([submission]) => submission.name)).toEqual([
      "N".repeat(100),
      undefined,
    ]);
  });

  it("honors the cohort interest switch", async () => {
    vi.stubEnv("COHORT_INTEREST_ENABLED", "false");
    const response = await POST(
      request('{"email":"person@example.com","communicationConsent":true}'),
    );

    expect(response.status).toBe(503);
    expect(registered).toEqual([]);
  });
});
