import { vi } from "vitest";

import * as adminAuth from "@/lib/http/adminAuth";
import * as networkAuth from "@/lib/http/networkAuth";
import * as rateLimit from "@/lib/http/requestRateLimit";

export const routeBuilder: networkAuth.NetworkSubject = {
  uid: "builder-1",
  email: "builder@example.org",
  emailVerified: true,
  isAdmin: false,
};
export const routeOperator: networkAuth.NetworkSubject = {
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
      .spyOn(networkAuth, "verifyBuilderSubject")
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
