import { describe, expect, it } from "vitest";

import {
  assessSpaceSessionReadiness,
  confirmSpaceSession,
  type SpaceSessionPlan,
} from "./sessionOperations";

const completePlan: SpaceSessionPlan = {
  id: "session:469-working-room-01",
  spaceId: "space:469-franklin",
  name: "Open working room",
  status: "draft",
  startsAt: "2026-09-24T22:00:00.000Z",
  endsAt: "2026-09-25T00:00:00.000Z",
  capacity: 12,
  host: { name: "Buffalo Projects", owner: "Buffalo Projects" },
  registration: { owner: "Buffalo Projects", href: "/open-cohort" },
  access: { owner: "469 Franklin Makerspace", detail: "Host opens the room" },
  accessibility: {
    owner: "469 Franklin Makerspace",
    detail: "Access details confirmed with registrants",
  },
  equipment: {
    owner: "Buffalo Projects",
    detail: "Wi-Fi, power, and working equipment checked",
  },
  conduct: { owner: "Buffalo Projects", detail: "Participant terms published" },
  safety: {
    owner: "469 Franklin Makerspace",
    detail: "Building plan confirmed",
  },
  cancellation: {
    owner: "Buffalo Projects",
    detail: "One cancellation path updates participants and public status",
  },
  emergency: {
    owner: "469 Franklin Makerspace",
    detail: "On-site emergency contact assigned",
  },
  communications: {
    owner: "Buffalo Projects",
    detail:
      "Confirmation, reminder, change, and follow-through messages assigned",
  },
  followThrough: {
    owner: "Buffalo Projects",
    detail: "Promises receive an owner and due date",
  },
  facilitator: { name: "Primary facilitator", owner: "Buffalo Projects" },
  backup: { name: "Backup facilitator", owner: "Buffalo Projects" },
  participationTerms: {
    owner: "Buffalo Projects",
    detail: "Free participation; people retain their work and choices",
  },
};

describe("Space Session operations", () => {
  it("refuses confirmation until every operating responsibility is assigned", () => {
    const incomplete: SpaceSessionPlan = {
      ...completePlan,
      access: null,
      emergency: null,
      followThrough: null,
    };

    expect(assessSpaceSessionReadiness(incomplete)).toEqual({
      ready: false,
      missing: ["access", "emergency", "follow-through"],
    });
    expect(() => confirmSpaceSession(incomplete)).toThrow(
      "Session is not ready: access, emergency, follow-through",
    );
  });

  it("confirms a complete Session without changing its owners or promises", () => {
    expect(assessSpaceSessionReadiness(completePlan)).toEqual({
      ready: true,
      missing: [],
    });

    expect(confirmSpaceSession(completePlan)).toEqual({
      ...completePlan,
      status: "confirmed",
    });
    expect(completePlan.status).toBe("draft");
  });

  it("rejects impossible time and capacity even when responsibilities exist", () => {
    expect(
      assessSpaceSessionReadiness({
        ...completePlan,
        capacity: 0,
        endsAt: completePlan.startsAt,
      }),
    ).toEqual({
      ready: false,
      missing: ["positive capacity", "valid time window"],
    });
  });

  it("treats blank assignments as missing and never revives a cancelled Session", () => {
    expect(
      assessSpaceSessionReadiness({
        ...completePlan,
        access: { owner: " ", detail: "Door opens" },
      }),
    ).toEqual({ ready: false, missing: ["access"] });

    expect(() =>
      confirmSpaceSession({ ...completePlan, status: "cancelled" }),
    ).toThrow("Only a draft Session can be confirmed");
  });
});
