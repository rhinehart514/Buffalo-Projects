import { vi } from "vitest";

import * as builderAuth from "@/builders/requestAuth";
import * as adminAuth from "@/services/http/adminAuth";
import type { NetworkSubject } from "@/services/http/networkAuth";
import * as rateLimit from "@/services/http/requestRateLimit";

export const routeBuilder: NetworkSubject = {
  uid: "builder-1",
  email: "builder@example.org",
  emailVerified: true,
  isAdmin: false,
};
export const routeOperator: NetworkSubject = {
  ...routeBuilder,
  isAdmin: true,
};

/** Stub the rate limit, builder session and operator check shared by build routes. */
export function stubBuildRouteAccess() {
  return {
    limit: vi
      .spyOn(rateLimit, "enforceApiRateLimit")
      .mockResolvedValue({ allowed: true }),
    subject: vi
      .spyOn(builderAuth, "verifyBuilderSubject")
      .mockResolvedValue(routeBuilder),
    admin: vi.spyOn(adminAuth, "verifyAdmin").mockResolvedValue(null),
  };
}

export function jsonRequest(url: string, body: string, method = "POST") {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body,
  });
}
